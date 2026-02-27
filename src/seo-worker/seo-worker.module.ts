import { Module } from '@nestjs/common';
import { SeoWorkerController } from './seo-worker.controller';
import { SeoWorkerService } from './seo-worker.service';
import { BrowserFactoryService } from './services/browser-factory.service';
import { OnPageBehaviorService } from './services/on-page-behavior.service';

@Module({
  controllers: [SeoWorkerController],
  providers: [SeoWorkerService, BrowserFactoryService, OnPageBehaviorService],
})
export class SeoWorkerModule {}
