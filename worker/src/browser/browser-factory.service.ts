import { Injectable, Logger } from '@nestjs/common';
import puppeteer, { Browser, Page } from 'puppeteer';
import { addExtra } from 'puppeteer-extra';
import Stealth from 'puppeteer-extra-plugin-stealth';
import { existsSync } from 'fs';
import { FingerprintProfile } from '../utils/fingerprint-generator';

export interface ProxyConfig {
  protocol: string;
  host: string;
  port: number;
  username?: string;
  password?: string;
}

export interface BrowserOptions {
  fingerprint: FingerprintProfile;
  proxy?: ProxyConfig;
  headless?: boolean;
}

export interface BrowserSession {
  browser: Browser;
  page: Page;
  fingerprint: FingerprintProfile;
}

const CHROME_PATHS = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

function resolveChromePath(): string | undefined {
  return CHROME_PATHS.find(existsSync);
}

@Injectable()
export class BrowserFactoryService {
  private readonly logger = new Logger(BrowserFactoryService.name);
  private readonly pptr: any;

  constructor() {
    this.pptr = addExtra(puppeteer as any);
    this.pptr.use(Stealth());
  }

  async createBrowser(options: BrowserOptions): Promise<BrowserSession> {
    const { fingerprint, proxy, headless = true } = options;

    const args = [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      `--window-size=${fingerprint.viewport.width},${fingerprint.viewport.height}`,
    ];

    if (proxy) {
      args.push(
        `--proxy-server=${proxy.protocol}://${proxy.host}:${proxy.port}`,
      );
    }

    const chromePath = resolveChromePath();
    this.logger.debug(
      chromePath
        ? `Using Chrome at: ${chromePath}`
        : 'Using bundled Chromium',
    );

    const browser = await this.pptr.launch({
      headless,
      executablePath: chromePath,
      args,
    });

    const page = await this.setupPage(browser, fingerprint, proxy);
    return { browser, page, fingerprint };
  }

  async setupPage(
    browser: Browser,
    fp: FingerprintProfile,
    proxy?: ProxyConfig,
  ): Promise<Page> {
    const page = await browser.newPage();

    await page.evaluateOnNewDocument(
      (platform: string, deviceMemory: number, hwConcurrency: number, isMobile: boolean) => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
        Object.defineProperty(navigator, 'platform', { get: () => platform });
        Object.defineProperty(navigator, 'deviceMemory', {
          get: () => deviceMemory,
        });
        Object.defineProperty(navigator, 'hardwareConcurrency', {
          get: () => hwConcurrency,
        });
        if (isMobile) {
          Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
        }
      },
      fp.platform,
      fp.deviceMemory,
      fp.hardwareConcurrency,
      !!fp.isMobile,
    );

    await page.setUserAgent(fp.ua);
    await page.setViewport({
      width: fp.viewport.width,
      height: fp.viewport.height,
      deviceScaleFactor: fp.viewport.deviceScaleFactor,
      isMobile: fp.viewport.isMobile || false,
      hasTouch: fp.viewport.hasTouch || false,
    });
    await page.emulateTimezone(fp.timezone);
    await page.setExtraHTTPHeaders({ 'Accept-Language': fp.language });

    if (proxy?.username && proxy?.password) {
      await page.authenticate({
        username: proxy.username,
        password: proxy.password,
      });
    }

    return page;
  }

  async closeBrowser(session: BrowserSession): Promise<void> {
    try {
      await session.browser.close();
    } catch (err) {
      this.logger.warn(`Browser close error: ${(err as Error).message}`);
    }
  }
}
