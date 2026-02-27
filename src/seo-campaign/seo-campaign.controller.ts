import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/auth/decorators/current-user.decorator';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ROLE } from 'src/role/role.constant';
import { User } from 'src/user/entities/user.entity';
import { SeoSessionService } from 'src/seo-session/seo-session.service';
import { GetSeoSessionsDto } from 'src/seo-session/dto/get-seo-sessions.dto';
import { SeoQueueService } from 'src/seo-queue/seo-queue.service';
import { ProxyService } from 'src/proxy/proxy.service';
import { CreateSeoCampaignDto } from './dto/create-seo-campaign.dto';
import { GetSeoCampaignsDto } from './dto/get-seo-campaigns.dto';
import { SeoCampaignService } from './seo-campaign.service';

@ApiTags('SEO Campaigns')
@ApiBearerAuth('jwt')
@UseGuards(JwtAuthGuard)
@Controller('seo/campaigns')
export class SeoCampaignController {
  constructor(
    private readonly campaignService: SeoCampaignService,
    private readonly sessionService: SeoSessionService,
    private readonly queueService: SeoQueueService,
    private readonly proxyService: ProxyService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create SEO campaign (deducts wallet, dispatches jobs)' })
  async create(
    @CurrentUser() user: User,
    @Body() dto: CreateSeoCampaignDto,
  ) {
    const { campaign, sessions } = await this.campaignService.createCampaign(
      user.id,
      dto,
    );

    // Push jobs to queue (after transaction committed)
    const proxy = await this.proxyService.getRandomActiveProxy();
    await this.queueService.pushCampaignJobs(campaign, sessions, proxy);

    return campaign;
  }

  @Get()
  @ApiOperation({ summary: 'List my campaigns' })
  async findMyCampaigns(
    @CurrentUser() user: User,
    @Query() query: GetSeoCampaignsDto,
  ) {
    return this.campaignService.findAll(user.id, query);
  }

  @Get('admin')
  @UseGuards(RolesGuard)
  @Roles(ROLE.SUPER_ADMIN)
  @ApiOperation({ summary: 'Admin: list all campaigns' })
  async findAllCampaigns(@Query() query: GetSeoCampaignsDto) {
    return this.campaignService.findAll(null, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get campaign detail with session summary' })
  async findOne(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const result = await this.campaignService.findByIdWithSummary(id);
    if (result.userId !== user.id) throw new ForbiddenException();
    return result;
  }

  @Get(':id/sessions')
  @ApiOperation({ summary: 'Get sessions for a campaign' })
  async findSessions(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: GetSeoSessionsDto,
  ) {
    await this.assertOwnership(user.id, id);
    return this.sessionService.findByCampaignId(id, query);
  }

  @Patch(':id/pause')
  @ApiOperation({ summary: 'Pause campaign' })
  async pause(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.assertOwnership(user.id, id);
    const campaign = await this.campaignService.pauseCampaign(id);
    const sessionIds =
      await this.sessionService.getQueuedSessionIdsByCampaign(id);
    if (sessionIds.length > 0) {
      await this.queueService.removeJobsBySessionIds(sessionIds);
    }
    return campaign;
  }

  @Patch(':id/resume')
  @ApiOperation({ summary: 'Resume paused campaign' })
  async resume(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.assertOwnership(user.id, id);
    const campaign = await this.campaignService.resumeCampaign(id);
    const sessions = await this.sessionService.findByCampaignId(id, {
      status: 'QUEUED' as any,
      limit: 10000,
    });
    if (sessions.data.length > 0) {
      const proxy = await this.proxyService.getRandomActiveProxy();
      await this.queueService.pushCampaignJobs(campaign, sessions.data, proxy);
    }
    return campaign;
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel campaign (refunds remaining sessions)' })
  async cancel(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    await this.assertOwnership(user.id, id);
    const sessionIds =
      await this.sessionService.getQueuedSessionIdsByCampaign(id);
    if (sessionIds.length > 0) {
      await this.queueService.removeJobsBySessionIds(sessionIds);
    }
    return this.campaignService.cancelCampaign(id);
  }

  private async assertOwnership(userId: number, campaignId: number) {
    const campaign = await this.campaignService.findById(campaignId);
    if (campaign.userId !== userId) throw new ForbiddenException();
  }
}
