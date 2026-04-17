import { applyDecorators, Type } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, ApiCreatedResponse, getSchemaPath } from '@nestjs/swagger';
import { ApiResponseDto } from '../dto/api-response.dto';

/**
 * Wraps a DTO in the standard ApiResponseDto for Swagger documentation.
 * Usage: @ApiStandardResponse(UserResponseDto, 200, 'User retrieved successfully')
 */
export function ApiStandardResponse(dto: Type, statusCode: 200 | 201 = 200, description?: string) {
  const ResponseDecorator = statusCode === 201 ? ApiCreatedResponse : ApiOkResponse;

  return applyDecorators(
    ApiExtraModels(ApiResponseDto, dto),
    ResponseDecorator({
      description: description || 'Successful operation',
      schema: {
        allOf: [
          { $ref: getSchemaPath(ApiResponseDto) },
          {
            properties: {
              status: { type: 'string', example: 'success' },
              message: { type: 'string', example: description || 'Request completed successfully' },
              data: { $ref: getSchemaPath(dto) },
            },
          },
        ],
      },
    })
  );
}

/**
 * Same as above but for array data payloads.
 */
export function ApiStandardArrayResponse(dto: Type, description?: string) {
  return applyDecorators(
    ApiExtraModels(ApiResponseDto, dto),
    ApiOkResponse({
      description: description || 'Successful operation',
      schema: {
        allOf: [
          { $ref: getSchemaPath(ApiResponseDto) },
          {
            properties: {
              status: { type: 'string', example: 'success' },
              message: { type: 'string', example: description || 'Request completed successfully' },
              data: {
                type: 'array',
                items: { $ref: getSchemaPath(dto) },
              },
            },
          },
        ],
      },
    })
  );
}
