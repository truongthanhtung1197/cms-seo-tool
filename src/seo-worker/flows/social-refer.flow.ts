import { Logger } from '@nestjs/common';
import { BrowserSession } from '../services/browser-factory.service';
import { OnPageBehaviorService } from '../services/on-page-behavior.service';
import { SOCIAL_REFERRERS } from '../constants/social-referrers.constant';
import { randomFromArray } from '../utils/random-utils';
import { FlowConfig, FlowResult, FlowType } from './flow.types';

const logger = new Logger('SocialReferFlow');

export async function runSocialReferFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;
  const referrer = randomFromArray(SOCIAL_REFERRERS);

  try {
    logger.debug(`Using referrer: ${referrer}`);
    await page.goto(config.url, {
      referer: referrer,
      waitUntil: 'networkidle2',
      timeout: 30000,
    });
    await behavior.naturalScroll(page);
    await behavior.waitOnPage(page, config.dwellSeconds);
    await behavior.clickInternalLinks(
      page,
      config.internalLinksCount,
      config.url,
      config.dwellSeconds,
    );

    return {
      success: true,
      flow: FlowType.SOCIAL_REFER,
      url: config.url,
      durationMs: Date.now() - start,
      pagesVisited: 1 + config.internalLinksCount,
      blockedByCaptcha: false,
    };
  } catch (err) {
    logger.error(`Social refer flow error: ${(err as Error).message}`);
    return {
      success: false,
      flow: FlowType.SOCIAL_REFER,
      url: config.url,
      durationMs: Date.now() - start,
      pagesVisited: 0,
      blockedByCaptcha: false,
      error: (err as Error).message,
    };
  }
}
