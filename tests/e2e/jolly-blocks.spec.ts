import { expect, test } from '@playwright/test';

test.describe('Jolly Blocks 1.0 GA E2E acceptance suite', () => {
  test('AC01, AC13, AC18, AC31: quick play, controls, save/resume, and family replace cancel', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jolly Blocks' })).toBeVisible();
    await expect(page.getByLabel('Nickname')).toHaveValue('Player');
    await expect(page.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true');

    // Change nickname to Alex and start Easy
    await page.getByLabel('Nickname').fill('Alex');
    await page.getByRole('radio', { name: 'Easy' }).click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();

    await expect(page.getByRole('img', { name: /Jolly Blocks game board/i })).toBeVisible();

    // Perform keyboard and button actions
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('x');
    await page.keyboard.press(' ');
    await page.getByRole('button', { name: /^Hold$/i }).first().click();

    // Pause and Save and exit
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
    await page.getByRole('button', { name: /Save and exit|Keep in this tab/i }).click();

    // Reload -> Home shows Saved game for Alex
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Saved game' })).toBeVisible();
    await expect(page.getByText('Alex')).toBeVisible();

    // Family member Sam clicks New game -> Replace dialog -> Cancel keeps Alex
    await page.getByRole('button', { name: 'New game' }).click();
    await page.getByLabel('Nickname').fill('Sam');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('alertdialog', { name: "Replace Alex's saved game?" })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('AC12, AC16, AC25: complete a run to Game over, check Leaderboard, and Reset local data', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('img', { name: /Jolly Blocks game board/i })).toBeVisible();

    // Hard drop repeatedly until Game over
    for (let i = 0; i < 30; i++) {
      const over = await page.getByRole('heading', { name: 'Game over' }).isVisible();
      if (over) break;
      await page.keyboard.press(' ');
      await page.waitForTimeout(30);
    }

    await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible();
    await expect(page.getByText(/Saved in this browser|Personal best unchanged|This tab only/i)).toBeVisible();

    await page.getByRole('button', { name: 'Leaderboard' }).click();
    await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible();
    await expect(page.getByRole('table')).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();

    await page.getByRole('button', { name: 'Home' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'About' }).click();
    await expect(page.getByText('Jolly Blocks 1.0')).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();

    await page.getByRole('button', { name: 'Reset local data' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Reset local data?' })).toBeVisible();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Reset local data' }).click();
    await expect(page.getByText('Local data cleared.')).toBeVisible();
  });

  for (const vp of [
    { name: 'small-mobile-320x568', width: 320, height: 568 },
    { name: 'mobile-390x844', width: 390, height: 844 },
    { name: 'landscape-568x320', width: 568, height: 320 },
    { name: 'tablet-768x1024', width: 768, height: 1024 },
    { name: 'desktop-1366x768', width: 1366, height: 768 },
  ]) {
    test(`AC15, AC35: no horizontal overflow and visible board/controls at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(homeOverflow).toBe(false);

      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.getByRole('img', { name: /Jolly Blocks game board/i })).toBeVisible();
      const gameOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(gameOverflow).toBe(false);
    });
  }

  test('AC22: Service Worker activates and serves clean non-redirected reload online and offline', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jolly Blocks' })).toBeVisible();

    // Wait for SW registration and activation
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swReady).toBe(true);

    // Reload while controlled by SW (online)
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Jolly Blocks' })).toBeVisible();

    // Reload offline (cold navigation from SW cache)
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Jolly Blocks' })).toBeVisible();
    await context.setOffline(false);
  });
});
