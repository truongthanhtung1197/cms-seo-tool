import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WorkerService } from './worker.service';

@Injectable()
export class WorkerHealthCron {
  private readonly logger = new Logger(WorkerHealthCron.name);
  private isRunning = false;

  constructor(private readonly workerService: WorkerService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async checkWorkerHealth() {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.workerService.checkHeartbeats();
    } catch (err) {
      this.logger.error(`Heartbeat check failed: ${(err as Error).message}`);
    } finally {
      this.isRunning = false;
    }
  }
}
