import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { BulkCreateProxyDto } from './dto/bulk-create-proxy.dto';
import { CreateProxyDto } from './dto/create-proxy.dto';
import { GetProxiesDto } from './dto/get-proxies.dto';
import { UpdateProxyDto } from './dto/update-proxy.dto';
import { ProxyService } from './proxy.service';

@ApiTags('Proxies')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLE.SUPER_ADMIN)
@Controller('proxies')
export class ProxyController {
  constructor(private readonly proxyService: ProxyService) {}

  @Get()
  @ApiOperation({ summary: 'List proxies (paginated, filterable)' })
  async findAll(@Query() query: GetProxiesDto) {
    return this.proxyService.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: 'Create single proxy' })
  async create(@Body() dto: CreateProxyDto) {
    return this.proxyService.create(dto);
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk import proxies' })
  async bulkCreate(@Body() dto: BulkCreateProxyDto) {
    return this.proxyService.bulkCreate(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update proxy' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProxyDto,
  ) {
    return this.proxyService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete proxy' })
  async remove(@Param('id', ParseIntPipe) id: number) {
    return this.proxyService.remove(id);
  }
}
