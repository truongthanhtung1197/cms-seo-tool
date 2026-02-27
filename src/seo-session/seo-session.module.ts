import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeoSession } from './entities/seo-session.entity';
import { SeoSessionService } from './seo-session.service';

@Module({
  imports: [TypeOrmModule.forFeature([SeoSession])],
  providers: [SeoSessionService],
  exports: [SeoSessionService],
})
export class SeoSessionModule {}
