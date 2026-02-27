import { Logger } from '@nestjs/common';
import { Page } from 'puppeteer';
import { BrowserSession } from '../browser/browser-factory.service';
import { OnPageBehaviorService } from '../browser/on-page-behavior.service';
import { gaussianDelay, sleep } from '../utils/random-utils';
import { DELAY_PRESETS } from '../constants/delay-presets.constant';
import { FlowConfig, FlowResult, FlowType } from './flow.types';
import { runDirectFlow } from './direct.flow';

const logger = new Logger('GoogleSearchFlow');
const MAX_PAGES = 3;

async function isCaptchaBlocked(page: Page): Promise<boolean> {
  const url = page.url();
  if (url.includes('/sorry/') || url.includes('google.com/sorry')) return true;
  return page.evaluate(() => {
    const hasForm = !!document.querySelector(
      'form#captcha-form, .g-recaptcha, #recaptcha',
    );
    const hasIframe = [...document.querySelectorAll('iframe')].some((f) =>
      (f as HTMLIFrameElement).src?.includes('recaptcha'),
    );
    const text = document.body?.innerText ?? '';
    return (
      hasForm ||
      hasIframe ||
      /unusual traffic|automated queries|not a robot/i.test(text)
    );
  });
}

async function dismissConsentPage(page: Page): Promise<void> {
  const consentBtn = await page.$(
    'button#L2AGLb, [aria-label="Accept all"], form[action*="consent"] button',
  );
  if (consentBtn) {
    logger.debug('Dismissing Google consent page');
    await consentBtn.click();
    await sleep(1500);
  }
}

async function typeKeyword(page: Page, keyword: string): Promise<void> {
  await page.waitForSelector('textarea[name="q"], input[name="q"]', {
    timeout: 10000,
  });
  const el = await page.$('textarea[name="q"]');
  if (el) {
    await el.click();
  } else {
    await page.click('input[name="q"]');
  }
  await sleep(300);
  for (const char of keyword) {
    await page.keyboard.type(char);
    await sleep(
      gaussianDelay(
        DELAY_PRESETS.keypress.mean,
        DELAY_PRESETS.keypress.std,
        DELAY_PRESETS.keypress.min,
        DELAY_PRESETS.keypress.max,
      ),
    );
  }
}

async function parseResultUrls(page: Page): Promise<string[]> {
  return page.$$eval('a[href]', (anchors) =>
    anchors
      .map((a) => {
        const href = (a as HTMLAnchorElement).href;
        if (href.includes('/url?')) {
          try {
            return new URL(href).searchParams.get('q') ?? '';
          } catch {
            return '';
          }
        }
        return href;
      })
      .filter((h) => h.startsWith('http') && !h.includes('google.com')),
  );
}

function findMatchingUrl(urls: string[], targetUrl: string): { url: string; position: number } | null {
  const targetHost = new URL(targetUrl).hostname;
  const index = urls.findIndex((u) => {
    try {
      return new URL(u).hostname === targetHost;
    } catch {
      return false;
    }
  });
  if (index === -1) return null;
  return { url: urls[index], position: index + 1 };
}

export async function runGoogleSearchFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;

  try {
    await page.goto('https://www.google.com', {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    await dismissConsentPage(page);

    if (await isCaptchaBlocked(page)) {
      logger.warn('CAPTCHA detected on Google homepage');
      return {
        success: false, flow: FlowType.GOOGLE_SEARCH, url: config.url,
        durationMs: Date.now() - start, pagesVisited: 0,
        blockedByCaptcha: true,
      };
    }

    try {
      await typeKeyword(page, config.keyword!);
    } catch (e) {
      logger.warn(`Google search selector failed: ${(e as Error).message}, falling back to Direct`);
      const directResult = await runDirectFlow(session, config, behavior);
      return { ...directResult, flow: FlowType.GOOGLE_SEARCH, fallbackToDirect: true };
    }

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
      page.keyboard.press('Enter'),
    ]);

    for (let pg = 1; pg <= MAX_PAGES; pg++) {
      if (await isCaptchaBlocked(page)) {
        logger.warn(`CAPTCHA on results page ${pg}, falling back to Direct`);
        const directResult = await runDirectFlow(session, config, behavior);
        return { ...directResult, flow: FlowType.GOOGLE_SEARCH, fallbackToDirect: true };
      }

      const resultUrls = await parseResultUrls(page);
      logger.debug(`Page ${pg}: found ${resultUrls.length} result URLs`);
      const match = findMatchingUrl(resultUrls, config.url);

      if (match) {
        logger.log(`Found target on page ${pg}, position ${match.position}: ${match.url}`);
        await sleep(
          gaussianDelay(
            DELAY_PRESETS.clickPre.mean,
            DELAY_PRESETS.clickPre.std,
            DELAY_PRESETS.clickPre.min,
            DELAY_PRESETS.clickPre.max,
          ),
        );
        await page.goto(match.url, { waitUntil: 'networkidle2', timeout: 30000 });
        await behavior.naturalScroll(page);
        await behavior.waitOnPage(page, config.dwellSeconds);
        await behavior.clickInternalLinks(
          page, config.internalLinksCount, config.url, config.subpageDwellSeconds,
        );

        return {
          success: true, flow: FlowType.GOOGLE_SEARCH, url: config.url,
          durationMs: Date.now() - start,
          pagesVisited: 1 + config.internalLinksCount,
          blockedByCaptcha: false,
          googlePageFound: pg,
          googlePositionFound: match.position,
          fallbackToDirect: false,
        };
      }

      if (pg < MAX_PAGES) {
        const nextBtn = await page.$('#pnnext') || await page.$('a[aria-label="Next page"]');
        if (!nextBtn) break;
        await nextBtn.click();
        await page.waitForNavigation({
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await sleep(gaussianDelay(1500, 500, 800, 3000));
      }
    }

    // Domain not found — fallback to Direct
    logger.log('Target not found in search results, falling back to Direct');
    const directResult = await runDirectFlow(session, config, behavior);
    return { ...directResult, flow: FlowType.GOOGLE_SEARCH, fallbackToDirect: true };
  } catch (err) {
    logger.error(`Google search flow error: ${(err as Error).message}`);
    try {
      const directResult = await runDirectFlow(session, config, behavior);
      return { ...directResult, flow: FlowType.GOOGLE_SEARCH, fallbackToDirect: true };
    } catch {
      return {
        success: false, flow: FlowType.GOOGLE_SEARCH, url: config.url,
        durationMs: Date.now() - start, pagesVisited: 0,
        blockedByCaptcha: false, error: (err as Error).message,
      };
    }
  }
}
