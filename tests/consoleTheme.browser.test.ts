import { expect, test } from 'bun:test';

const origin = process.env.SYSTEM_TEST_ORIGIN;
const playwright = process.env.SYSTEM_TEST_PLAYWRIGHT;

test.skipIf(!origin || !playwright)(
  'console theme and responsive quota layout',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      const files = ['claude', 'codex', 'claude'].map((type, i) => ({
        name: type + '-' + i + '.json',
        type,
        auth_index: String(i),
        status: 'active',
      }));
      await page.route(
        '**/v8/management/**',
        (route: { request(): { url(): string }; fulfill(reply: object): Promise<void> }) =>
          route.fulfill({
            json: new URL(route.request().url()).pathname.endsWith('/credentials') ? { files } : {},
          })
      );
      await page.goto(origin + '/#/dashboard');
      await page.locator('input[type=password]').fill('fixture-only');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.waitForURL('**/#/dashboard');
      await page.locator('.main-content h1').first().waitFor();
      expect(
        await page.evaluate(async () => {
          await document.fonts.ready;
          const style = getComputedStyle(document.body);
          return [style.fontSize, style.fontWeight, document.fonts.check('440 13px Inter')];
        })
      ).toEqual(['13px', '440', true]);
      await page.goto(origin + '/#/quota');
      await page.getByText('claude-0.json', { exact: true }).first().waitFor();
      for (const [theme, color] of [
        ['light', '#fafafa'],
        ['dark', '#080808'],
        ['white', '#ffffff'],
      ]) {
        expect(
          await page.evaluate((value: string) => {
            document.documentElement.dataset.theme = value;
            return getComputedStyle(document.body).getPropertyValue('--app-bg').trim();
          }, theme)
        ).toBe(color);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('heading', { name: 'Quota Management' }).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        390
      );
    } finally {
      await browser.close();
    }
  },
  30000
);
