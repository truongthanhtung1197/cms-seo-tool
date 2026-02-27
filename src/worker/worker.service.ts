import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Repository } from 'typeorm';
import { GetWorkersDto } from './dto/get-workers.dto';
import { Worker } from './entities/worker.entity';

@Injectable()
export class WorkerService {
  private readonly logger = new Logger(WorkerService.name);

  constructor(
    @InjectRepository(Worker)
    private readonly workerRepo: Repository<Worker>,
    @Inject('WORKER_REDIS') private readonly redis: Redis,
  ) {}

  async findAll(query: GetWorkersDto) {
    const { page = 1, limit = 10, status } = query;
    const qb = this.workerRepo.createQueryBuilder('w');

    if (status) qb.andWhere('w.status = :status', { status });

    qb.orderBy('w.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async findById(id: number): Promise<Worker | null> {
    return this.workerRepo.findOne({ where: { id } });
  }

  async checkHeartbeats(): Promise<void> {
    const workers = await this.workerRepo.find();
    for (const worker of workers) {
      const key = `worker:${worker.name}:heartbeat`;
      const value = await this.redis.get(key);

      if (value) {
        if (worker.status === 'offline') {
          worker.status = 'online';
        }
        worker.lastHeartbeat = new Date();
      } else {
        if (worker.status !== 'offline') {
          this.logger.warn(`Worker ${worker.name} (${worker.id}) went offline`);
          worker.status = 'offline';
          worker.currentThreads = 0;
        }
      }
      await this.workerRepo.save(worker);
    }
  }
}
