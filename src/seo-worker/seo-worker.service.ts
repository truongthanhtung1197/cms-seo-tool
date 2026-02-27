import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { BrowserFactoryService } from './services/browser-factory.service';
import { OnPageBehaviorService } from './services/on-page-behavior.service';
import { generateFingerprint } from './utils/fingerprint-generator';
import { runGoogleSearchFlow } from './flows/google-search.flow';
import { runDirectFlow } from './flows/direct.flow';
import { runSocialReferFlow } from './flows/social-refer.flow';
import { FlowResult, FlowType } from './flows/flow.types';
import { RunSessionDto } from './dto/run-session.dto';

@Injectable()
export class SeoWorkerService {
  private readonly logger = new Logger(SeoWorkerService.name);

  constructor(
    private readonly browserFactory: BrowserFactoryService,
    private readonly behavior: OnPageBehaviorService,
  ) {}

  async runSession(dto: RunSessionDto): Promise<FlowResult> {
    if (dto.flow === FlowType.GOOGLE_SEARCH && !dto.keyword) {
      throw new BadRequestException(
        'keyword is required for GOOGLE_SEARCH flow',
      );
    }

    const fingerprint = generateFingerprint();
    const session = await this.browserFactory.createBrowser({
      fingerprint,
      proxy: dto.proxy,
      headless: dto.headless,
    });

    const config = {
      url: dto.url,
      keyword: dto.keyword,
      dwellSeconds: dto.dwellSeconds,
      internalLinksCount: dto.internalLinksCount,
    };

    try {
      this.logger.log(`Running ${dto.flow} session for ${dto.url}`);
      switch (dto.flow) {
        case FlowType.GOOGLE_SEARCH:
          return await runGoogleSearchFlow(session, config, this.behavior);
        case FlowType.DIRECT:
          return await runDirectFlow(session, config, this.behavior);
        case FlowType.SOCIAL_REFER:
          return await runSocialReferFlow(session, config, this.behavior);
      }
    } finally {
      await this.browserFactory.closeBrowser(session);
    }
  }
}
