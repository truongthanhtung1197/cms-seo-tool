# Google Search Automation — Puppeteer Research
Date: 2026-02-27 | Status: Complete

---

## 1. Google Search Automation — Selectors (2025-2026)

Google changes CSS classes frequently. Prefer ARIA and data attributes.

### Reliable selectors

```js
// Search input — aria-label is stable
await page.locator('::-p-aria(Search)').fill(query);
// or fallback
await page.locator('textarea[name="q"], input[name="q"]').fill(query);

// Submit
await page.locator('::-p-aria(Google Search)[role="button"]').click();
// or press Enter
await page.keyboard.press('Enter');

// Results container — data-async-context is more stable than div.g
const results = await page.$$eval('[data-sokoban-container] a[href], h3', els =>
  els.map(el => ({
    title: el.textContent?.trim(),
    href: el.getAttribute('href')
  })).filter(r => r.href?.startsWith('/url?') || r.href?.startsWith('http'))
);

// Pagination — "Next" button
await page.locator('::-p-aria(Next)[role="link"]').click();
// or: await page.locator('#pnnext').click();
```

**Key insight:** `textarea[name="q"]` replaced `input[name="q"]` in 2023 search bar. Fallback with comma selector handles both. ARIA locators (`-p-aria`) are most resilient to DOM reshuffles.

**Result URL parsing:** Google wraps organic URLs in `/url?q=<encoded>`. Extract with:
```js
const clean = new URL('https://www.google.com' + href).searchParams.get('q');
```

---

## 2. CAPTCHA Detection — Bail Out Strategy

Never attempt to solve; detect and abort.

```js
async function isBlocked(page) {
  const url = page.url();
  // URL-based signals
  if (url.includes('/sorry/') || url.includes('google.com/sorry')) return true;

  // DOM-based detection
  const signals = await page.evaluate(() => {
    const hasCaptchaForm = !!document.querySelector('form#captcha-form, .g-recaptcha, #recaptcha');
    const hasIframe = [...document.querySelectorAll('iframe')].some(f =>
      f.src?.includes('recaptcha') || f.src?.includes('captcha')
    );
    const bodyText = document.body?.innerText || '';
    const hasBlockText = /unusual traffic|automated queries|not a robot/i.test(bodyText);
    return hasCaptchaForm || hasIframe || hasBlockText;
  });

  return signals;
}

// Usage
if (await isBlocked(page)) {
  console.warn('[worker] CAPTCHA detected — bailing out');
  return { blocked: true };
}
```

**Google's /sorry/ page** is the primary trigger. DOM checks are fallback. No solving — just bail and optionally rotate proxy/session.

---

## 3. Social Referrer Header Spoofing

`document.referrer` is set by the *browser* based on navigation history, not the HTTP `Referer` header. Two reliable methods:

### Method A — Navigate via data URL (most reliable)

```js
// Encodes the target URL as if user clicked a link from a social page
async function gotoWithReferrer(page, targetUrl, referrerUrl) {
  // Build a minimal HTML page that immediately navigates
  const html = `<html><body><a id="l" href="${targetUrl}">go</a>
    <script>document.getElementById('l').click();</script></body></html>`;
  await page.goto(`data:text/html,${encodeURIComponent(html)}`, { waitUntil: 'domcontentloaded' });
  // page.url() is now targetUrl; document.referrer is set to the data: origin (not ideal)
}

// Better: use page.goto referrer option (CDP-level)
await page.goto(targetUrl, {
  referer: referrerUrl,   // Sets HTTP Referer header AND document.referrer
  waitUntil: 'networkidle2'
});
```

### Method B — setExtraHTTPHeaders (HTTP header only)

```js
await page.setExtraHTTPHeaders({ 'Referer': 'https://t.co/abc123' });
await page.goto(targetUrl);
// Sets HTTP request Referer header but NOT document.referrer reliably
```

**Verdict:** `page.goto(url, { referer })` is the cleanest. It sets the CDP navigation referrer which propagates to `document.referrer`. Confirmed working in Puppeteer ≥ v21 via GoToOptions.referer. `setExtraHTTPHeaders` sets the outgoing HTTP header but browser security policies may not reflect it in `document.referrer`.

**Social referrers to rotate:**
```js
const SOCIAL_REFS = [
  'https://t.co/',
  'https://www.facebook.com/',
  'https://l.instagram.com/',
  'https://www.linkedin.com/',
];
```

---

## 4. Internal Link Detection

```js
async function getInternalLinks(page, baseUrl) {
  const origin = new URL(baseUrl).origin; // e.g. https://example.com

  return page.$$eval('a[href]', (anchors, origin) => {
    return anchors
      .map(a => {
        try {
          // Resolve relative URLs against page origin
          const abs = new URL(a.getAttribute('href'), window.location.href).href;
          return abs;
        } catch { return null; }
      })
      .filter(href => {
        if (!href) return false;
        if (!href.startsWith(origin)) return false;       // external
        if (href.includes('#')) return false;              // anchor fragment
        if (/^javascript:/i.test(href)) return false;     // js: protocol
        if (/\.(pdf|jpg|png|gif|zip|css|js)$/i.test(href)) return false; // assets
        return true;
      });
  }, origin);
}

// Deduplicate
const links = [...new Set(await getInternalLinks(page, page.url()))];
```

**Key filters:**
- Same `origin` only (handles subdomain differences correctly)
- Strip `#fragment` links (same-page anchors)
- Exclude asset extensions
- Use `new URL(href, base)` to resolve relative paths correctly

---

## 5. Smooth Scroll Simulation

```js
async function smoothScroll(page, totalPx = null, stepMs = 80) {
  await page.evaluate(async (totalPx, stepMs) => {
    const maxScroll = totalPx ?? document.documentElement.scrollHeight;
    const scrollStep = () => new Promise(resolve => requestAnimationFrame(resolve));

    let scrolled = 0;
    while (scrolled < maxScroll) {
      // Variable step size — human reads in bursts
      const chunk = Math.floor(Math.random() * 120) + 60; // 60-180px
      window.scrollBy({ top: chunk, behavior: 'instant' });
      scrolled += chunk;

      // Random micro-pause: simulate eye movement / reading
      await new Promise(r => setTimeout(r, stepMs + Math.random() * 150));
      await scrollStep();
    }
  }, totalPx, stepMs);
}

// Scroll down then partially back up (natural reading pattern)
async function naturalScroll(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await smoothScroll(page, height * 0.7);                    // scroll 70% down
  await new Promise(r => setTimeout(r, 800 + Math.random() * 1200)); // pause
  await page.evaluate(() =>                                   // scroll back up ~20%
    window.scrollBy({ top: -(window.scrollY * 0.2), behavior: 'smooth' })
  );
}
```

**Key techniques:**
- `requestAnimationFrame` to yield between frames (avoids blocking the event loop)
- Random chunk sizes (60-180px) to avoid constant-velocity detection
- Micro-pauses between chunks mimic reading fixations
- Partial scroll-back signals engaged user, not a bot

---

## Summary

| Topic | Recommended Approach |
|---|---|
| Search input | `textarea[name="q"]` + ARIA fallback |
| Search results | `[data-sokoban-container] a[href]` or parse `/url?q=` |
| Pagination | `#pnnext` or ARIA `Next` link |
| CAPTCHA detect | URL `/sorry/` + DOM `.g-recaptcha` + body text |
| Referrer | `page.goto(url, { referer })` |
| Internal links | `$$eval('a[href]')` + origin filter + exclude fragments/assets |
| Smooth scroll | `scrollBy` + random chunks + rAF + micro-pauses |

---

## Unresolved Questions

1. Google's `/url?q=` redirect wrapper may not appear for all result types (featured snippets, knowledge panels) — need to handle raw `href` from `h3 > a` directly.
2. `data-sokoban-container` attribute was observed in 2024-2025; Google may rename it. Need runtime fallback (e.g., `.tF2Cxc`, `div.g`).
3. `page.goto(url, { referer })` behavior for `document.referrer` needs verification against Puppeteer v22+ / Chrome 120+ since Referrer-Policy headers on target sites can nullify the referrer.
4. Proxy/session rotation strategy after CAPTCHA bail-out is out of scope here — needs separate research.

---

Sources:
- [Puppetaria: accessibility-first Puppeteer scripts](https://developer.chrome.com/blog/puppetaria/)
- [Page interactions — Puppeteer](https://pptr.dev/guides/page-interactions)
- [GoToOptions interface — Puppeteer](https://pptr.dev/api/puppeteer.gotooptions)
- [How to Bypass CAPTCHA With Puppeteer — Oxylabs](https://oxylabs.io/blog/puppeteer-bypass-captcha)
- [Puppeteer headers guide — ZenRows](https://www.zenrows.com/blog/puppeteer-headers)
- [Extract All Links with Puppeteer — CaptureKit](https://www.capturekit.dev/blog/how-to-extract-all-links-from-a-website-using-puppeteer)
- [Scroll in Puppeteer — WebShare](https://www.webshare.io/academy-article/puppeteer-scroll)
- [Puppeteer smooth scroll — ScrapeOps](https://scrapeops.io/puppeteer-web-scraping-playbook/nodejs-puppeteer-scroll-page/)
