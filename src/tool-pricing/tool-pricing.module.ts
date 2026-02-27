import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ToolPricing } from './entities/tool-pricing.entity';
import { ToolPricingController } from './tool-pricing.controller';
import { ToolPricingService } from './tool-pricing.service';

@Module({
  imports: [TypeOrmModule.forFeature([ToolPricing])],
  controllers: [ToolPricingController],
  providers: [ToolPricingService],
  exports: [ToolPricingService],
})
export class ToolPricingModule {}
