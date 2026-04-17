# Enterprise Secure NestJS Boilerplate

A fully robust, ultra-secure, and production-ready enterprise backend boilerplate built with **NestJS**, **TypeORM**, **PostgreSQL**, and **TypeScript**.

## Features (Pro Max)
*   **NestJS Framework**: Full dependency injection, modular architecture, decorators, and lifecycle hooks out-of-the-box.
*   **PostgreSQL + TypeORM**: Production-configured database with entities, migrations, repository pattern, and retry logic.
*   **DTO-Everywhere Pattern**: Every request body and API response uses strictly typed DTOs with `class-validator` decorators, ensuring both runtime validation and auto-generated Swagger schemas.
*   **Swagger Auto-Documentation**: DTOs feed directly into `@nestjs/swagger` using `@ApiProperty` decorators — zero manual YAML. Run `npm run generate:swagger` for an interactive DTO scaffolder.
*   **Highly Secure**: Built-in `helmet` (HTTP headers), configurable `CORS`, and `@nestjs/throttler` for granular rate limiting.
*   **Fail-Fast Environment Validation**: Uses `Joi` to validate `process.env` at boot via `@nestjs/config`. Missing variables crash instantly with clear messages.
*   **Global Exception Filter**: Custom `AllExceptionsFilter` catches all errors — TypeORM `QueryFailedError`, `EntityNotFoundError`, `HttpException`, and unknown errors — returning clean, uniform JSON (stack traces hidden in production).
*   **Unified Responses**: A `ResponseInterceptor` wraps every response into `{ status, message, data }` format automatically. Custom `@ApiStandardResponse()` decorator documents it in Swagger.
*   **Automated Logging**: Winston + `winston-daily-rotate-file` with a `LoggingInterceptor` that logs every request with duration.
*   **JWT Authentication**: Passport-based JWT strategy with `@Public()` to opt-out, `@Roles()` for RBAC, and `@CurrentUser()` to extract the user.
*   **Clean Architecture**: Strict modular 3-layer pattern — Modules → Controllers → Services — with DTOs bridging all layers.

## Architecture & Design
This boilerplate enforces a strict, loosely-coupled modular architecture:
- **Modules** encapsulate features (Auth, Users, Health, etc.)
- **Controllers** handle HTTP, validate via DTOs, and delegate to services
- **Services** contain all business logic, fully decoupled from HTTP
- **Entities** define the database schema via TypeORM decorators
- **DTOs** define request shapes (with validation) and response shapes (for Swagger)

**For a detailed breakdown of the exact folder structure, see [BE_STRUCTURE.md](./BE_STRUCTURE.md).**


## API Documentation (Swagger)
Swagger UI is auto-generated from DTO decorators and mounted at `http://localhost:<PORT>/api-docs`.

**Production Security:** When `NODE_ENV=production`, visiting `/api-docs` requires basic auth (configured via `SWAGGER_USER` and `SWAGGER_PASSWORD` in `.env`).

### Auto-Generating DTOs
**CRITICAL RULE:** Every endpoint MUST have request/response DTOs with `@ApiProperty` decorators.

To scaffold DTOs instantly from JSON payloads:
```bash
npm run generate:swagger
```
The interactive CLI will:
1. Ask for the module name and DTO base name
2. Accept your request/response JSON payloads
3. Reverse-engineer them into fully decorated DTO classes with `@ApiProperty` + `class-validator`
4. Save directly to `src/modules/<module>/dto/`


## Getting Started

1.  **Clone / Copy this directory**
2.  **Install dependencies**:
    ```bash
    npm install
    ```
3.  **Environment Setup**:
    ```bash
    cp .env.example .env
    ```
    Populate `.env` with your PostgreSQL credentials and a secure JWT secret (min 32 chars).
4.  **Create the PostgreSQL database**:
    ```bash
    createdb nest_boilerplate
    ```
5.  **Run in Development** (auto-syncs schema):
    ```bash
    npm run start:dev
    ```
6.  **Build for Production**:
    ```bash
    npm run build
    npm start
    ```

## Database Migrations
In production, disable `synchronize` and use migrations:
```bash
# Generate a migration from entity changes
npm run migration:generate -- src/migrations/AddNewField

# Run pending migrations
npm run migration:run

# Revert the last migration
npm run migration:revert
```
