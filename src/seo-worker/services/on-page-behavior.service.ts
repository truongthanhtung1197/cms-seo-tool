import { Injectable, Logger } from '@nestjs/common';
import { Page } from 'puppeteer';
import { gaussianDelay, sleep } from '../utils/random-utils';
import { DELAY_PRESETS } from '../constants/delay-presets.constant';

@Injectable()
export class OnPageBehaviorService {
  private readonly logger = new Logger(OnPageBehaviorService.name);

  async smoothScroll(page: Page, totalPx?: number): Promise<void> {
    await page.evaluate(async (maxPx: number | null) => {
      const target = maxPx ?? document.documentElement.scrollHeight;
      const rAF = () =>
        new Promise<void>((r) => requestAnimationFrame(() => r()));
      let scrolled = 0;
      // Random speed phases: fast/medium/slow
      const speeds = ['fast', 'medium', 'slow'] as const;
      let currentSpeed = speeds[Math.floor(Math.random() * 3)];
      let stepsInPhase = 0;
      const phaseLength = () => Math.floor(Math.random() * 8) + 3; // 3-10 steps per phase
      let maxSteps = phaseLength();

      while (scrolled < target) {
        // Switch speed phase randomly
        if (stepsInPhase >= maxSteps) {
          currentSpeed = speeds[Math.floor(Math.random() * 3)];
          maxSteps = phaseLength();
          stepsInPhase = 0;
          // Random pause between phases (simulates reader stopping to read)
          if (Math.random() < 0.3) {
            await new Promise<void>((r) =>
              setTimeout(r, 500 + Math.random() * 2000),
            );
          }
        }

        let chunk: number;
        let delay: number;
        switch (currentSpeed) {
          case 'fast':
            chunk = Math.floor(Math.random() * 200) + 120; // 120-320px
            delay = 30 + Math.random() * 80;               // 30-110ms
            break;
          case 'slow':
            chunk = Math.floor(Math.random() * 60) + 20;   // 20-80px
            delay = 200 + Math.random() * 400;              // 200-600ms
            break;
          default: // medium
            chunk = Math.floor(Math.random() * 120) + 60;  // 60-180px
            delay = 80 + Math.random() * 150;               // 80-230ms
        }

        window.scrollBy({ top: chunk, behavior: 'instant' as ScrollBehavior });
        scrolled += chunk;
        stepsInPhase++;
        await new Promise<void>((r) => setTimeout(r, delay));
        await rAF();
      }
    }, totalPx ?? null);
  }

  async naturalScroll(page: Page): Promise<void> {
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    await this.smoothScroll(page, Math.floor(height * 0.7));

    const pause = gaussianDelay(
      DELAY_PRESETS.scroll.mean,
      DELAY_PRESETS.scroll.std,
      DELAY_PRESETS.scroll.min,
      DELAY_PRESETS.scroll.max,
    );
    await sleep(pause);

    await page.evaluate(() => {
      window.scrollBy({ top: -(window.scrollY * 0.2), behavior: 'smooth' });
    });
  }

  async waitOnPage(_page: Page, seconds: number): Promise<void> {
    const jitter = 0.2;
    const base = seconds * 1000;
    const deviation = base * jitter;
    const actual = gaussianDelay(base, deviation / 2, base * 0.8, base * 1.2);
    this.logger.debug(`Dwelling on page for ${actual}ms`);
    await sleep(actual);
  }

  async getInternalLinks(page: Page, baseUrl: string): Promise<string[]> {
    const origin = new URL(baseUrl).origin;
    const EXCLUDED_EXT =
      /\.(pdf|jpg|jpeg|png|gif|svg|webp|zip|css|js|woff2?)$/i;

    const links = await page.$$eval(
      'a[href]',
      (anchors, originStr, excludedPattern) => {
        const regex = new RegExp(excludedPattern);
        return anchors
          .map((a) => {
            try {
              return new URL(
                (a as HTMLAnchorElement).getAttribute('href') ?? '',
                window.location.href,
              ).href;
            } catch {
              return null;
            }
          })
          .filter((href): href is string => {
            if (!href) return false;
            if (!href.startsWith(originStr)) return false;
            if (href.includes('#')) return false;
            if (/^javascript:/i.test(href)) return false;
            if (regex.test(href)) return false;
            return true;
          });
      },
      origin,
      EXCLUDED_EXT.source,
    );

    return [...new Set(links)];
  }

  async clickInternalLinks(
    page: Page,
    count: number,
    baseUrl: string,
    waitPerPage: number,
  ): Promise<void> {
    const links = await this.getInternalLinks(page, baseUrl);
    if (links.length === 0) {
      this.logger.debug('No internal links found');
      return;
    }

    const shuffled = links.sort(() => Math.random() - 0.5).slice(0, count);

    for (const link of shuffled) {
      try {
        const delay = gaussianDelay(
          DELAY_PRESETS.clickPre.mean,
          DELAY_PRESETS.clickPre.std,
          DELAY_PRESETS.clickPre.min,
          DELAY_PRESETS.clickPre.max,
        );
        await sleep(delay);
        this.logger.debug(`Navigating to internal link: ${link}`);
        await page.goto(link, {
          waitUntil: 'domcontentloaded',
          timeout: 30000,
        });
        await this.naturalScroll(page);
        await this.waitOnPage(page, waitPerPage);
      } catch (err) {
        this.logger.warn(
          `Internal link nav failed: ${(err as Error).message}`,
        );
      }
    }
  }
}
