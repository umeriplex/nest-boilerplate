import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import basicAuth from 'express-basic-auth';

export function setupSwagger(app: INestApplication, configService: ConfigService): void {
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');

  // Lock Swagger behind basic auth in production
  if (nodeEnv === 'production') {
    const swaggerUser = configService.get<string>('SWAGGER_USER', 'admin');
    const swaggerPassword = configService.get<string>('SWAGGER_PASSWORD', 'supersecret');

    app.use(
      '/api-docs',
      basicAuth({
        users: { [swaggerUser]: swaggerPassword },
        challenge: true,
        unauthorizedResponse: 'Unauthorized Access',
      }),
    );
  }

  const config = new DocumentBuilder()
    .setTitle('Enterprise Backend API')
    .setDescription('NestJS + PostgreSQL + TypeORM enterprise boilerplate API documentation')
    .setVersion('1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
      'access-token',
    )
    .addServer(`http://localhost:${configService.get<number>('PORT', 3000)}`)
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });
}
