// Structured logs (P0-21, ADR 15): one JSON object per line on stdout, with the request or job
// it belongs to, which Fly.io and any log store can search. The shape matches Nest's
// LoggerService, so `app.useLogger(new JsonLogger())` sends Nest's own lines here too.
import { currentContext } from './context.js';

export type LogLevel = 'fatal' | 'error' | 'warn' | 'log' | 'debug' | 'verbose';

export interface LogLine {
  time: string;
  level: LogLevel;
  context?: string;
  msg: string;
  requestId?: string;
  jobId?: string;
  jobName?: string;
  stack?: string;
}

type Write = (line: string) => void;

const toText = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (value instanceof Error) return value.message;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

export class JsonLogger {
  constructor(private readonly write: Write = (line) => process.stdout.write(`${line}\n`)) {}

  log(message: unknown, ...rest: unknown[]): void {
    this.emit('log', message, rest);
  }

  warn(message: unknown, ...rest: unknown[]): void {
    this.emit('warn', message, rest);
  }

  debug(message: unknown, ...rest: unknown[]): void {
    this.emit('debug', message, rest);
  }

  verbose(message: unknown, ...rest: unknown[]): void {
    this.emit('verbose', message, rest);
  }

  fatal(message: unknown, ...rest: unknown[]): void {
    this.emit('fatal', message, rest);
  }

  /** Nest calls error(message, stack, context); an Error passed as the message keeps its stack. */
  error(message: unknown, ...rest: unknown[]): void {
    const stack =
      message instanceof Error
        ? message.stack
        : rest.length >= 2 && typeof rest[0] === 'string'
          ? rest[0]
          : undefined;
    const tail = stack !== undefined && !(message instanceof Error) ? rest.slice(1) : rest;
    this.emit('error', message, tail, stack);
  }

  private emit(level: LogLevel, message: unknown, rest: unknown[], stack?: string): void {
    // Nest passes the logger's context as the last argument.
    const last = rest.at(-1);
    const context = typeof last === 'string' ? last : undefined;
    const run = currentContext();
    const line: LogLine = {
      time: new Date().toISOString(),
      level,
      ...(context ? { context } : {}),
      msg: toText(message),
      ...(run.requestId ? { requestId: run.requestId } : {}),
      ...(run.jobId ? { jobId: run.jobId } : {}),
      ...(run.jobName ? { jobName: run.jobName } : {}),
      ...(stack ? { stack } : {}),
    };
    this.write(JSON.stringify(line));
  }
}

/**
 * JSON lines in production, or anywhere with LOG_FORMAT=json; Nest's readable coloured lines
 * otherwise, for people reading a terminal.
 */
export function jsonLogs(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    env.LOG_FORMAT === 'json' || (env.NODE_ENV === 'production' && env.LOG_FORMAT !== 'pretty')
  );
}
