import { Logger } from '@nestjs/common';
import { BrowserSession } from '../browser/browser-factory.service';
import { OnPageBehaviorService } from '../browser/on-page-behavior.service';
import { FlowConfig, FlowResult, FlowType } from './flow.types';

const logger = new Logger('DirectFlow');

export async function runDirectFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;

  try {
    await page.goto(config.url, { waitUntil: 'networkidle2', timeout: 30000 });
    await behavior.naturalScroll(page);
    await behavior.waitOnPage(page, config.dwellSeconds);
    await behavior.clickInternalLinks(
      page,
      config.internalLinksCount,
      config.url,
      config.subpageDwellSeconds,
    );

    return {
      success: true,
      flow: FlowType.DIRECT,
      url: config.url,
      durationMs: Date.now() - start,
      pagesVisited: 1 + config.internalLinksCount,
      blockedByCaptcha: false,
      fallbackToDirect: false,
    };
  } catch (err) {
    logger.error(`Direct flow error: ${(err as Error).message}`);
    return {
      success: false,
      flow: FlowType.DIRECT,
      url: config.url,
      durationMs: Date.now() - start,
      pagesVisited: 0,
      blockedByCaptcha: false,
      error: (err as Error).message,
    };
  }
}
