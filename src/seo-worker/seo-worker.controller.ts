import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SeoWorkerService } from './seo-worker.service';
import { RunSessionDto } from './dto/run-session.dto';
import { FlowResult, FlowType } from './flows/flow.types';

@ApiTags('SEO Worker Test')
@Controller('test')
export class SeoWorkerController {
  constructor(private readonly service: SeoWorkerService) {}

  @Post('run-session')
  @ApiOperation({
    summary: 'Run a single SEO traffic simulation session',
    description:
      'POC only — no auth required. Runs Puppeteer session and returns result.',
  })
  @ApiResponse({
    status: 201,
    description: 'Session completed',
    schema: {
      example: {
        success: true,
        flow: FlowType.DIRECT,
        url: 'https://example.com',
        durationMs: 15420,
        pagesVisited: 3,
        blockedByCaptcha: false,
      },
    },
  })
  async runSession(@Body() dto: RunSessionDto): Promise<FlowResult> {
    return this.service.runSession(dto);
  }
}
