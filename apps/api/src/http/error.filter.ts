import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { DomainErrorKind } from '@amplify/shared';
import { DomainError } from '@amplify/shared';
import { currentContext, reportError } from '@amplify/shared/server';

const STATUS: Record<DomainErrorKind, HttpStatus> = {
  not_found: HttpStatus.NOT_FOUND,
  forbidden: HttpStatus.FORBIDDEN,
  conflict: HttpStatus.CONFLICT,
  invalid: HttpStatus.BAD_REQUEST,
};

interface JsonResponse {
  headersSent?: boolean;
  status(code: number): { json(body: unknown): void };
}

/**
 * Every error an HTTP request can end in (P0-21). A DomainError from core becomes its status with
 * its stable code (P0-15); Nest's own HTTP errors keep their answer. Anything else is a bug: it
 * is logged with its stack, reported to Sentry, and the caller gets a plain 500. Every error
 * answer carries the request id, which is also in the log line and the Sentry event, so one id
 * finds all three.
 */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Http');

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<JsonResponse>();
    const { requestId } = currentContext();
    const answer = (status: number, body: Record<string, unknown>) => {
      if (response.headersSent) return;
      response.status(status).json({ ...body, requestId });
    };

    if (error instanceof DomainError) {
      const status = STATUS[error.kind];
      answer(status, { statusCode: status, code: error.code, message: error.message });
      return;
    }

    if (error instanceof HttpException && error.getStatus() < 500) {
      const body = error.getResponse();
      answer(
        error.getStatus(),
        typeof body === 'string' ? { statusCode: error.getStatus(), message: body } : { ...body },
      );
      return;
    }

    this.report(error);
    answer(HttpStatus.INTERNAL_SERVER_ERROR, {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    });
  }

  private report(error: unknown): void {
    const failure = error instanceof Error ? error : new Error(String(error));
    this.logger.error(failure.message, failure.stack);
    reportError(failure);
  }
}
