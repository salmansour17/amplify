import { Controller, Get } from '@nestjs/common';
import { version } from '../config.js';
import { Public } from '../tenancy/index.js';

export interface HealthStatus {
  status: 'ok';
  /** The commit that is running, so a deploy can check that it is live (P0-20). */
  version: string;
}

/** Liveness check for the load balancer and deploys. Public, holds no tenant data. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return { status: 'ok', version: version() };
  }
}
