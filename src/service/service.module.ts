import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComplimentaryService } from 'src/complimentary/complimentary.service';
import { Complimentary } from 'src/complimentary/entities/complimentary.entity';
import { FileRelation } from 'src/file-relation/entities/file-relation.entity';
import { File } from 'src/file/entities/file.entity';
import { OrderDetail } from 'src/order-detail/entities/order-detail.entity';
import { ImportServiceProcessor } from 'src/service/import.processor';
import { Service } from './entities/service.entity';
import { ServiceController } from './service.controller';
import { ServiceService } from './service.service';
@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD || undefined,
      },
    }),
    BullModule.registerQueue({
      name: 'import-queue',
    }),
    TypeOrmModule.forFeature([Service, Complimentary, OrderDetail, File, FileRelation]),
  ],
  controllers: [ServiceController],
  providers: [ServiceService, ComplimentaryService, ImportServiceProcessor],
  exports: [ServiceService],
})
export class ServiceModule {}
