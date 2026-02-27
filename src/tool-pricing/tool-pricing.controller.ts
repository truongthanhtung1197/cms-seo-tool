import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { CreateToolPricingDto } from './dto/create-tool-pricing.dto';
import { UpdateToolPricingDto } from './dto/update-tool-pricing.dto';
import { ToolPricingService } from './tool-pricing.service';

@ApiTags('Tool Pricing')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLE.SUPER_ADMIN)
@Controller('tools/:toolId/pricing')
export class ToolPricingController {
  constructor(private readonly pricingService: ToolPricingService) {}

  @Get()
  @ApiOperation({ summary: 'List pricing for a tool' })
  async findAll(@Param('toolId', ParseIntPipe) toolId: number) {
    return this.pricingService.findByToolId(toolId);
  }

  @Post()
  @ApiOperation({ summary: 'Create pricing variant' })
  async create(
    @Param('toolId', ParseIntPipe) toolId: number,
    @Body() dto: CreateToolPricingDto,
  ) {
    return this.pricingService.create(toolId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update pricing' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateToolPricingDto,
  ) {
    return this.pricingService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete pricing' })
  async remove(@Param('id', ParseIntPipe) id: number) {
    return this.pricingService.remove(id);
  }
}
