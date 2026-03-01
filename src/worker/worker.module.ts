import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { AuthModule } from 'src/auth/auth.module';
import { Worker } from './entities/worker.entity';
import { WorkerController } from './worker.controller';
import { WorkerHealthCron } from './worker-health.cron';
import { WorkerService } from './worker.service';

const redisProvider = {
  provide: 'WORKER_REDIS',
  useFactory: () =>
    new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
    }),
};

@Module({
  imports: [TypeOrmModule.forFeature([Worker]), AuthModule],
  controllers: [WorkerController],
  providers: [redisProvider, WorkerService, WorkerHealthCron],
  exports: [WorkerService],
})
export class WorkerModule {}
