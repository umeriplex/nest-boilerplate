# Backend Structure (BE\_STRUCTURE)

This document describes the purpose of each directory and key files. The architecture is **modular, loosely-coupled, and built on NestJS conventions**.

## Directory Overview

```
src/
  main.ts                                    # Entry point
  app.module.ts                              # Root module
  config/
    database.config.ts                       # TypeORM async configuration
    data-source.ts                           # Standalone DataSource for CLI migrations
    logger.config.ts                         # Winston logger configuration
    swagger.config.ts                        # Swagger setup + production basic-auth
  common/
    index.ts                                 # Barrel export for all shared utilities
    dto/
      api-response.dto.ts                    # Standard response/error/pagination DTOs
      pagination-query.dto.ts                # Reusable pagination query DTO
    decorators/
      api-response.decorator.ts             # @ApiStandardResponse() for Swagger
      current-user.decorator.ts             # @CurrentUser() param decorator
      public.decorator.ts                   # @Public() to bypass JWT
      roles.decorator.ts                    # @Roles('admin') for RBAC
      skip-response.decorator.ts            # @SkipResponseInterceptor()
    filters/
      all-exceptions.filter.ts              # Global exception filter
    guards/
      jwt-auth.guard.ts                     # JWT authentication guard
      roles.guard.ts                        # Role-based access guard
    interceptors/
      logging.interceptor.ts                # Request logging with duration
      response.interceptor.ts               # Wraps all responses in { status, message, data }
  modules/
    auth/
      auth.module.ts                        # Auth module definition
      auth.controller.ts                    # Register, Login, GetMe endpoints
      auth.service.ts                       # Auth business logic
      dto/
        register.dto.ts                     # Registration request DTO
        login.dto.ts                        # Login request DTO
        auth-response.dto.ts                # Auth response DTO (user + token)
      strategies/
        jwt.strategy.ts                     # Passport JWT strategy
    users/
      users.module.ts                       # Users module definition
      users.service.ts                      # User CRUD operations
      user.entity.ts                        # TypeORM User entity
      dto/
        user-response.dto.ts                # User response DTO (excludes password)
    health/
      health.module.ts                      # Health check module
      health.controller.ts                  # GET /health endpoint
      dto/
        health-response.dto.ts              # Health response DTO
  migrations/                               # TypeORM migration files
scripts/
  generate-swagger.ts                       # Interactive DTO generator CLI
```

---

## Key Files & Purposes

### Root

-   `main.ts`: NestJS bootstrap. Configures global pipes, Swagger, helmet, CORS, versioning, and Winston logger.
-   `app.module.ts`: Root module. Imports ConfigModule (Joi env validation), TypeOrmModule, ThrottlerModule, and all feature modules. Registers global guards, filters, and interceptors.

### config/

-   `database.config.ts`: TypeORM async configuration injected via `@nestjs/config`. PostgreSQL connection with retry logic.
-   `data-source.ts`: Standalone `DataSource` for TypeORM CLI migrations only.
-   `logger.config.ts`: Winston logger options — console + daily-rotate-file transports.
-   `swagger.config.ts`: `DocumentBuilder` setup, basic-auth gate in production.

### common/

-   `dto/api-response.dto.ts`: Standard `ApiResponseDto<T>`, `ApiErrorResponseDto`, `PaginatedResponseDto<T>` used by all endpoints.
-   `dto/pagination-query.dto.ts`: Reusable `?page=1&limit=10` query DTO.
-   `filters/all-exceptions.filter.ts`: Catches **all** exceptions — `HttpException`, TypeORM `QueryFailedError` / `EntityNotFoundError`, and unknown errors. Returns uniform JSON.
-   `interceptors/response.interceptor.ts`: Auto-wraps controller return values into `{ status: 'success', message, data }`.
-   `interceptors/logging.interceptor.ts`: Logs `METHOD /path — Xms` for every request via Winston.
-   `guards/jwt-auth.guard.ts`: Passport JWT guard. Skips validation for `@Public()` routes.
-   `guards/roles.guard.ts`: RBAC. Checks `@Roles('admin')` against `req.user.role`.
-   `decorators/`: `@Public()`, `@Roles()`, `@CurrentUser()`, `@SkipResponseInterceptor()`, `@ApiStandardResponse()`.

### modules/auth/

-   `auth.controller.ts`: `POST /register`, `POST /login`, `GET /me`. Uses DTOs for body validation and Swagger documentation.
-   `auth.service.ts`: Registration (duplicate check, hash, JWT), Login (credential validation, JWT). Zero HTTP knowledge.
-   `dto/`: `RegisterDto`, `LoginDto`, `AuthResponseDto` — all with `@ApiProperty` + `class-validator` decorators.
-   `strategies/jwt.strategy.ts`: Passport strategy. Extracts Bearer token, validates against DB via `UsersService`.

### modules/users/

-   `user.entity.ts`: TypeORM entity. UUID PK, bcrypt `@BeforeInsert`/`@BeforeUpdate` hooks, `matchPassword()` method, `password` excluded from selects.
-   `users.service.ts`: `findById`, `findByEmail`, `create`, `findAll`.
-   `dto/user-response.dto.ts`: Response DTO with `@Exclude()`/`@Expose()` to strip sensitive fields.

### modules/health/

-   `health.controller.ts`: Simple `GET /api/v1/health` returning uptime + timestamp.

### scripts/

-   `generate-swagger.ts`: Interactive CLI. Paste JSON → auto-generates DTO classes with `@ApiProperty` + `class-validator` decorators into the correct module directory.