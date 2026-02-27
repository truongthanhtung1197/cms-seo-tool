import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BulkCreateProxyDto } from './dto/bulk-create-proxy.dto';
import { CreateProxyDto } from './dto/create-proxy.dto';
import { GetProxiesDto } from './dto/get-proxies.dto';
import { UpdateProxyDto } from './dto/update-proxy.dto';
import { Proxy } from './entities/proxy.entity';

@Injectable()
export class ProxyService {
  constructor(
    @InjectRepository(Proxy)
    private readonly proxyRepo: Repository<Proxy>,
  ) {}

  async findAll(query: GetProxiesDto) {
    const { page = 1, limit = 10, status, country, protocol } = query;
    const qb = this.proxyRepo.createQueryBuilder('p');

    if (status) qb.andWhere('p.status = :status', { status });
    if (country) qb.andWhere('p.country = :country', { country });
    if (protocol) qb.andWhere('p.protocol = :protocol', { protocol });

    qb.orderBy('p.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async create(dto: CreateProxyDto): Promise<Proxy> {
    const proxy = this.proxyRepo.create(dto);
    return this.proxyRepo.save(proxy);
  }

  async bulkCreate(dto: BulkCreateProxyDto): Promise<Proxy[]> {
    const proxies = dto.proxies.map((p) => this.proxyRepo.create(p));
    return this.proxyRepo.save(proxies);
  }

  async update(id: number, dto: UpdateProxyDto): Promise<Proxy> {
    const proxy = await this.proxyRepo.findOne({ where: { id } });
    if (!proxy) throw new NotFoundException('Proxy not found');
    Object.assign(proxy, dto);
    return this.proxyRepo.save(proxy);
  }

  async remove(id: number): Promise<void> {
    const proxy = await this.proxyRepo.findOne({ where: { id } });
    if (!proxy) throw new NotFoundException('Proxy not found');
    await this.proxyRepo.softRemove(proxy);
  }

  async getRandomActiveProxy(): Promise<Proxy | null> {
    const proxy = await this.proxyRepo
      .createQueryBuilder('p')
      .where('p.status = :status', { status: 'active' })
      .orderBy('RAND()')
      .getOne();

    if (proxy) {
      proxy.lastUsedAt = new Date();
      await this.proxyRepo.save(proxy);
    }

    return proxy;
  }
}
