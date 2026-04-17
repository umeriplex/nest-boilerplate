import { SetMetadata } from '@nestjs/common';

export const SKIP_RESPONSE_INTERCEPTOR = 'skipResponseInterceptor';

/**
 * Skip the global ResponseInterceptor for a specific handler or controller.
 */
export const SkipResponseInterceptor = () => SetMetadata(SKIP_RESPONSE_INTERCEPTOR, true);
