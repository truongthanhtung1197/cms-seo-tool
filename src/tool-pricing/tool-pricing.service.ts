import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateToolPricingDto } from './dto/create-tool-pricing.dto';
import { UpdateToolPricingDto } from './dto/update-tool-pricing.dto';
import { ToolPricing } from './entities/tool-pricing.entity';

@Injectable()
export class ToolPricingService {
  constructor(
    @InjectRepository(ToolPricing)
    private readonly pricingRepo: Repository<ToolPricing>,
  ) {}

  async findByToolId(toolId: number): Promise<ToolPricing[]> {
    return this.pricingRepo.find({ where: { toolId } });
  }

  async findActiveByToolAndVariant(
    toolId: number,
    variant: string,
  ): Promise<ToolPricing | null> {
    return this.pricingRepo.findOne({
      where: { toolId, variant, isActive: true },
    });
  }

  async create(
    toolId: number,
    dto: CreateToolPricingDto,
  ): Promise<ToolPricing> {
    const pricing = this.pricingRepo.create({ ...dto, toolId });
    return this.pricingRepo.save(pricing);
  }

  async update(id: number, dto: UpdateToolPricingDto): Promise<ToolPricing> {
    const pricing = await this.pricingRepo.findOne({ where: { id } });
    if (!pricing) throw new NotFoundException('Pricing not found');
    Object.assign(pricing, dto);
    return this.pricingRepo.save(pricing);
  }

  async remove(id: number): Promise<void> {
    const pricing = await this.pricingRepo.findOne({ where: { id } });
    if (!pricing) throw new NotFoundException('Pricing not found');
    await this.pricingRepo.softRemove(pricing);
  }
}
