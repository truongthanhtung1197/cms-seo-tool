import { Module } from '@nestjs/common';
import { BrowserFactoryService } from './browser-factory.service';
import { OnPageBehaviorService } from './on-page-behavior.service';

@Module({
  providers: [BrowserFactoryService, OnPageBehaviorService],
  exports: [BrowserFactoryService, OnPageBehaviorService],
})
export class BrowserModule {}
