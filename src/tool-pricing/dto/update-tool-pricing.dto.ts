import { PartialType } from '@nestjs/swagger';
import { CreateToolPricingDto } from './create-tool-pricing.dto';

export class UpdateToolPricingDto extends PartialType(CreateToolPricingDto) {}
