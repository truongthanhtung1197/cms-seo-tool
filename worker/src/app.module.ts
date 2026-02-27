import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WorkerProcessorModule } from './worker-processor/worker-processor.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    WorkerProcessorModule,
  ],
})
export class AppModule {}
