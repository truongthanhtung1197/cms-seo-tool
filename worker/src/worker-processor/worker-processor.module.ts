import { Module } from '@nestjs/common';
import { BrowserModule } from '../browser/browser.module';
import { WorkerProcessorService } from './worker-processor.service';
import { WorkerHeartbeatService } from './worker-heartbeat.service';

@Module({
  imports: [BrowserModule],
  providers: [WorkerProcessorService, WorkerHeartbeatService],
})
export class WorkerProcessorModule {}
