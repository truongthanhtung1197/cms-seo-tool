import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateToolDto } from './dto/update-tool.dto';
import { Tool } from './entities/tool.entity';

@Injectable()
export class ToolService {
  constructor(
    @InjectRepository(Tool)
    private readonly toolRepo: Repository<Tool>,
  ) {}

  async findAll(): Promise<Tool[]> {
    return this.toolRepo.find({ relations: ['pricing'] });
  }

  async findBySlug(slug: string): Promise<Tool | null> {
    return this.toolRepo.findOne({
      where: { slug },
      relations: ['pricing'],
    });
  }

  async update(id: number, dto: UpdateToolDto): Promise<Tool> {
    const tool = await this.toolRepo.findOne({ where: { id } });
    if (!tool) throw new NotFoundException('Tool not found');
    Object.assign(tool, dto);
    return this.toolRepo.save(tool);
  }
}
