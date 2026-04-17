import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (query: string): Promise<string> =>
  new Promise((res) => rl.question(query, res));

const askMultiline = (query: string): Promise<string> => {
  console.log(`\n${query} (Paste JSON, then type 'EOF' on a new line and press Enter):`);
  return new Promise((resolve) => {
    let content = '';
    const onLine = (line: string) => {
      if (line.trim() === 'EOF') {
        rl.removeListener('line', onLine);
        resolve(content);
      } else {
        content += line + '\n';
      }
    };
    rl.on('line', onLine);
  });
};

// ---- Schema Inference ----

const inferType = (value: unknown): string => {
  if (value === null) return 'string';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

const toPascalCase = (str: string): string =>
  str
    .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
    .replace(/^./, (chr) => chr.toUpperCase());

const toClassName = (str: string): string => toPascalCase(str.replace(/[^a-zA-Z0-9]/g, ' '));

interface FieldDef {
  name: string;
  tsType: string;
  swaggerType: string;
  example: unknown;
  isArray: boolean;
  nestedClass?: string;
  nestedFields?: FieldDef[];
}

function analyzeFields(obj: Record<string, unknown>, parentName: string): FieldDef[] {
  const fields: FieldDef[] = [];

  for (const [key, value] of Object.entries(obj)) {
    const field: FieldDef = {
      name: key,
      tsType: 'string',
      swaggerType: 'string',
      example: value,
      isArray: false,
    };

    if (value === null || value === undefined) {
      field.tsType = 'string';
      field.swaggerType = 'string';
    } else if (Array.isArray(value)) {
      field.isArray = true;
      if (value.length > 0 && typeof value[0] === 'object' && value[0] !== null) {
        const nestedName = `${parentName}${toClassName(key)}Item`;
        field.nestedClass = nestedName;
        field.nestedFields = analyzeFields(value[0] as Record<string, unknown>, nestedName);
        field.tsType = `${nestedName}Dto[]`;
        field.swaggerType = 'nested-array';
      } else {
        field.tsType = 'string[]';
        field.swaggerType = 'array';
      }
    } else if (typeof value === 'object') {
      const nestedName = `${parentName}${toClassName(key)}`;
      field.nestedClass = nestedName;
      field.nestedFields = analyzeFields(value as Record<string, unknown>, nestedName);
      field.tsType = `${nestedName}Dto`;
      field.swaggerType = 'nested';
    } else if (typeof value === 'number') {
      field.tsType = 'number';
      field.swaggerType = 'number';
    } else if (typeof value === 'boolean') {
      field.tsType = 'boolean';
      field.swaggerType = 'boolean';
    } else {
      field.tsType = 'string';
      field.swaggerType = 'string';
    }

    fields.push(field);
  }

  return fields;
}

// ---- Code Generation ----

function generateDtoClass(className: string, fields: FieldDef[], isRequest: boolean): string {
  let code = '';

  // Generate nested classes first
  for (const field of fields) {
    if (field.nestedClass && field.nestedFields) {
      code += generateDtoClass(`${field.nestedClass}Dto`, field.nestedFields, isRequest);
      code += '\n';
    }
  }

  code += `export class ${className} {\n`;

  for (const field of fields) {
    const example = field.example;
    const exampleStr =
      typeof example === 'string'
        ? `'${example}'`
        : JSON.stringify(example);

    // Swagger decorator
    if (field.swaggerType === 'nested') {
      code += `  @ApiProperty({ type: () => ${field.nestedClass}Dto })\n`;
    } else if (field.swaggerType === 'nested-array') {
      code += `  @ApiProperty({ type: () => [${field.nestedClass}Dto] })\n`;
    } else if (field.isArray) {
      code += `  @ApiProperty({ type: [String], example: ${exampleStr} })\n`;
    } else {
      code += `  @ApiProperty({ example: ${exampleStr} })\n`;
    }

    // Validation decorators (request DTOs only)
    if (isRequest) {
      if (field.swaggerType === 'string') {
        code += `  @IsString()\n  @IsNotEmpty()\n`;
      } else if (field.swaggerType === 'number') {
        code += `  @IsNumber()\n`;
      } else if (field.swaggerType === 'boolean') {
        code += `  @IsBoolean()\n`;
      }
    }

    code += `  ${field.name}: ${field.tsType};\n\n`;
  }

  code += '}\n';
  return code;
}

function generateFile(
  reqClassName: string | null,
  reqFields: FieldDef[] | null,
  resClassName: string | null,
  resFields: FieldDef[] | null,
): string {
  const imports = new Set<string>();
  imports.add(`import { ApiProperty } from '@nestjs/swagger';`);

  if (reqFields) {
    imports.add(
      `import { IsString, IsNotEmpty, IsNumber, IsBoolean, IsOptional } from 'class-validator';`,
    );
  }

  let code = Array.from(imports).join('\n') + '\n\n';

  if (reqClassName && reqFields) {
    code += `// ---- Request DTO ----\n\n`;
    code += generateDtoClass(reqClassName, reqFields, true);
    code += '\n';
  }

  if (resClassName && resFields) {
    code += `// ---- Response DTO ----\n\n`;
    code += generateDtoClass(resClassName, resFields, false);
  }

  return code;
}

// ---- Main ----

async function main() {
  console.log('🚀 NestJS Swagger DTO Generator\n');
  console.log('This tool generates DTO classes with @ApiProperty & class-validator decorators.\n');

  const moduleName = await ask('1. Module name? (e.g. auth, users, products): ');
  const dtoName = await ask('2. DTO base name? (e.g. create-user, login, update-product): ');

  const hasReq = (await ask('3. Does this endpoint have a request body? (y/n): ')).toLowerCase() === 'y';
  const hasRes = (await ask('4. Does this endpoint have a response DTO? (y/n): ')).toLowerCase() === 'y';

  let reqFields: FieldDef[] | null = null;
  let reqClassName: string | null = null;
  let resFields: FieldDef[] | null = null;
  let resClassName: string | null = null;

  if (hasReq) {
    const reqJsonStr = await askMultiline('5. Paste the REQUEST body JSON example');
    if (reqJsonStr.trim()) {
      const reqObj = JSON.parse(reqJsonStr);
      reqClassName = `${toClassName(dtoName)}Dto`;
      reqFields = analyzeFields(reqObj, toClassName(dtoName));
    }
  }

  if (hasRes) {
    const resJsonStr = await askMultiline('6. Paste the RESPONSE data JSON example');
    if (resJsonStr.trim()) {
      const resObj = JSON.parse(resJsonStr);
      resClassName = `${toClassName(dtoName)}ResponseDto`;
      resFields = analyzeFields(resObj, `${toClassName(dtoName)}Response`);
    }
  }

  rl.close();

  const code = generateFile(reqClassName, reqFields, resClassName, resFields);

  // Determine output path
  const dtoFileName = `${dtoName}.dto.ts`;
  const moduleDir = path.join(__dirname, '..', 'src', 'modules', moduleName, 'dto');

  if (!fs.existsSync(moduleDir)) {
    fs.mkdirSync(moduleDir, { recursive: true });
  }

  const filePath = path.join(moduleDir, dtoFileName);
  fs.writeFileSync(filePath, code, 'utf-8');

  console.log(`\n✅ Generated: src/modules/${moduleName}/dto/${dtoFileName}`);
  console.log(`\n📋 Next steps:`);
  console.log(`   1. Review and adjust the generated DTOs`);
  console.log(`   2. Import them in your controller`);
  console.log(`   3. Use @ApiStandardResponse(${resClassName || reqClassName}) on the endpoint`);
  console.log(`   4. Use @Body() dto: ${reqClassName || 'YourDto'} in the handler\n`);
}

main().catch((err) => {
  console.error('\n❌ Error:', err.message);
  rl.close();
});
