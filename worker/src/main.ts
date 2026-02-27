import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  app.enableShutdownHooks();

  const logger = new Logger('Worker');
  const workerId = process.env.WORKER_ID || 'worker-default';
  const concurrency = process.env.WORKER_CONCURRENCY || '3';
  logger.log(`Worker ${workerId} started, concurrency: ${concurrency}`);
}
bootstrap();
