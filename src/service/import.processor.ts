import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CreateServiceDto } from 'src/service/dto/create-service.dto';
import { ServiceService } from 'src/service/service.service';

@Processor('import-queue')
export class ImportServiceProcessor extends WorkerHost {
  private readonly logger = new Logger(ImportServiceProcessor.name);

  constructor(private readonly serviceService: ServiceService) {
    super();
  }

  async process(
    job: Job<{
      services: CreateServiceDto[];
      userId: number;
    }>,
  ) {
    this.logger.log('start Process import job ---->:');
    const { services, userId } = job.data;

    await this.serviceService.importService(services, userId);

    this.logger.log(
      `Imported ${services.length} services for user ${userId}`,
    );
  }
}
