import pino, { type DestinationStream } from 'pino';

export interface LogContext {
  bookingId?: string;
  hotelId?: string;
  requestId?: string;
  code?: string;
}

function safeContext(context: LogContext): LogContext {
  return {
    ...(context.bookingId && { bookingId: context.bookingId }),
    ...(context.hotelId && { hotelId: context.hotelId }),
    ...(context.requestId && { requestId: context.requestId }),
    ...(context.code && { code: context.code }),
  };
}

export function createLogger(service: string, destination?: DestinationStream) {
  const logger = pino({ base: { service } }, destination);
  return {
    info(event: string, context: LogContext = {}) {
      logger.info(safeContext(context), event);
    },
    error(event: string, context: LogContext = {}) {
      logger.error(safeContext(context), event);
    },
  };
}
