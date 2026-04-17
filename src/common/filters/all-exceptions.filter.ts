import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Inject,
  LoggerService,
} from '@nestjs/common';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Request, Response } from 'express';
import { QueryFailedError, EntityNotFoundError } from 'typeorm';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: unknown = undefined;

    // NestJS HttpException (includes BadRequest, Unauthorized, etc.)
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object') {
        const res = exceptionResponse as Record<string, unknown>;
        message = (res.message as string) || exception.message;
        // class-validator returns message as array
        if (Array.isArray(res.message)) {
          message = 'Validation failed';
          errors = (res.message as string[]).map((msg) => ({ message: msg }));
        }
      }
    }
    // TypeORM: query failed (e.g. unique constraint violation)
    else if (exception instanceof QueryFailedError) {
      const err = exception as QueryFailedError & { code?: string; detail?: string };
      status = HttpStatus.BAD_REQUEST;
      if (err.code === '23505') {
        message = 'Duplicate value — a record with this value already exists';
      } else {
        message = 'Database query error';
      }
      this.logger.error(`QueryFailedError: ${err.message}`, err.stack, 'AllExceptionsFilter');
    }
    // TypeORM: entity not found
    else if (exception instanceof EntityNotFoundError) {
      status = HttpStatus.NOT_FOUND;
      message = 'Resource not found';
    }
    // Unknown errors
    else if (exception instanceof Error) {
      message =
        process.env.NODE_ENV === 'development' ? exception.message : 'Internal server error';
      this.logger.error(
        `Unhandled Exception: ${exception.message}`,
        exception.stack,
        'AllExceptionsFilter'
      );
    }

    const errorResponse = {
      status: 'error' as const,
      message,
      ...(errors ? { errors } : {}),
      ...(process.env.NODE_ENV === 'development'
        ? {
            path: request.url,
            method: request.method,
            timestamp: new Date().toISOString(),
          }
        : {}),
    };

    response.status(status).json(errorResponse);
  }
}
