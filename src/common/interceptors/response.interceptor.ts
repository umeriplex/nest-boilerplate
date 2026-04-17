import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { SKIP_RESPONSE_INTERCEPTOR } from '../decorators/skip-response.decorator';

export interface FormattedResponse<T> {
  status: 'success';
  message: string;
  data: T;
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, FormattedResponse<T>> {
  constructor(private reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<FormattedResponse<T>> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_RESPONSE_INTERCEPTOR, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (skip) {
      return next.handle();
    }

    return next.handle().pipe(
      map((data) => {
        // If the controller already returned a formatted response, pass through
        if (data && typeof data === 'object' && 'status' in data && 'message' in data) {
          return data;
        }

        return {
          status: 'success' as const,
          message: 'Request completed successfully',
          data: data ?? null,
        };
      }),
    );
  }
}
