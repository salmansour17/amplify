import { Controller, Get } from '@nestjs/common';
import { Public } from '../tenancy/index.js';

export interface HealthStatus {
  status: 'ok';
}

/** Liveness check for the load balancer and deploys. Public, holds no tenant data. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthStatus {
    return { status: 'ok' };
  }
}
