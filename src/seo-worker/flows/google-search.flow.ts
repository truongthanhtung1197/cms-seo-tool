import { Logger } from '@nestjs/common';
import { Page } from 'puppeteer';
import { BrowserSession } from '../services/browser-factory.service';
import { OnPageBehaviorService } from '../services/on-page-behavior.service';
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
  // Google cookie consent (EU/some regions)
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

function findMatchingUrl(urls: string[], targetUrl: string): string | null {
  const targetHost = new URL(targetUrl).hostname;
  return urls.find((u) => {
    try {
      return new URL(u).hostname === targetHost;
    } catch {
      return false;
    }
  }) ?? null;
}

export async function runGoogleSearchFlow(
  session: BrowserSession,
  config: FlowConfig,
  behavior: OnPageBehaviorService,
): Promise<FlowResult> {
  const start = Date.now();
  const { page } = session;

  try {
    // Navigate to Google
    await page.goto('https://www.google.com', {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    // Handle cookie consent page if present
    await dismissConsentPage(page);

    if (await isCaptchaBlocked(page)) {
      logger.warn('CAPTCHA detected on Google homepage');
      return {
        success: false, flow: FlowType.GOOGLE_SEARCH, url: config.url,
        durationMs: Date.now() - start, pagesVisited: 0,
        blockedByCaptcha: true,
      };
    }

    // Type keyword — on selector failure, fallback to Direct
    try {
      await typeKeyword(page, config.keyword!);
    } catch (e) {
      logger.warn(`Google search selector failed: ${(e as Error).message}, falling back to Direct`);
      return runDirectFlow(session, config, behavior);
    }

    // Press Enter + wait for navigation simultaneously to avoid race condition
    logger.debug('Submitting search query...');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }),
      page.keyboard.press('Enter'),
    ]);
    logger.debug(`Search results loaded: ${page.url()}`);

    // Search through result pages
    for (let pg = 1; pg <= MAX_PAGES; pg++) {
      if (await isCaptchaBlocked(page)) {
        logger.warn(`CAPTCHA on results page ${pg}, falling back to Direct`);
        return runDirectFlow(session, config, behavior);
      }

      const resultUrls = await parseResultUrls(page);
      logger.debug(`Page ${pg}: found ${resultUrls.length} result URLs`);
      const match = findMatchingUrl(resultUrls, config.url);
      logger.debug(match ? `Matched: ${match}` : `No match for ${new URL(config.url).hostname}`);

      if (match) {
        logger.log(`Found target on page ${pg}: ${match}`);
        await sleep(
          gaussianDelay(
            DELAY_PRESETS.clickPre.mean,
            DELAY_PRESETS.clickPre.std,
            DELAY_PRESETS.clickPre.min,
            DELAY_PRESETS.clickPre.max,
          ),
        );
        await page.goto(match, { waitUntil: 'networkidle2', timeout: 30000 });
        await behavior.naturalScroll(page);
        await behavior.waitOnPage(page, config.dwellSeconds);
        await behavior.clickInternalLinks(
          page, config.internalLinksCount, config.url, config.dwellSeconds,
        );

        return {
          success: true, flow: FlowType.GOOGLE_SEARCH, url: config.url,
          durationMs: Date.now() - start,
          pagesVisited: 1 + config.internalLinksCount,
          blockedByCaptcha: false,
        };
      }

      // Try next page
      if (pg < MAX_PAGES) {
        const nextBtn = await page.$('#pnnext');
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
    return runDirectFlow(session, config, behavior);
  } catch (err) {
    logger.error(`Google search flow error: ${(err as Error).message}`);
    // On any unexpected error, try Direct fallback
    try {
      return await runDirectFlow(session, config, behavior);
    } catch (fallbackErr) {
      return {
        success: false, flow: FlowType.GOOGLE_SEARCH, url: config.url,
        durationMs: Date.now() - start, pagesVisited: 0,
        blockedByCaptcha: false, error: (err as Error).message,
      };
    }
  }
}
