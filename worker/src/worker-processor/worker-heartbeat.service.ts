import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class WorkerHeartbeatService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerHeartbeatService.name);
  private redis: Redis;
  private interval: NodeJS.Timeout;
  private readonly workerId = process.env.WORKER_ID || 'worker-default';
  private readonly heartbeatKey: string;

  constructor() {
    this.heartbeatKey = `worker:${this.workerId}:heartbeat`;
  }

  onModuleInit() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
    });

    this.sendHeartbeat();
    this.interval = setInterval(() => this.sendHeartbeat(), 30000);
    this.logger.log(`Heartbeat started for ${this.workerId}`);
  }

  async onModuleDestroy() {
    clearInterval(this.interval);
    await this.redis.del(this.heartbeatKey);
    await this.redis.quit();
    this.logger.log('Heartbeat stopped, key removed');
  }

  private async sendHeartbeat(): Promise<void> {
    try {
      await this.redis.set(this.heartbeatKey, Date.now().toString(), 'EX', 60);
    } catch (err) {
      this.logger.warn(`Heartbeat failed: ${(err as Error).message}`);
    }
  }
}
