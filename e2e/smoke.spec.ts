import { test, expect } from '@playwright/test';
test('login renders and security headers are present', async ({ page }) => {
  const response = await page.goto('/login');
  expect(response?.status()).toBe(200);
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response?.headers()['x-content-type-options']).toBe('nosniff');
});
test('anonymous posts request is rejected as JSON', async ({ request }) => {
  const response = await request.get('/api/posts');
  expect(response.status()).toBe(401);
  expect(response.headers()['content-type']).toContain('application/json');
  expect(await response.json()).toHaveProperty('error');
});
test('cron rejects requests without authorization', async ({ request }) => {
  const response = await request.get('/api/cron/cleanup');
  expect([401, 503]).toContain(response.status());
  expect(await response.json()).toHaveProperty('error');
});

test('public login and registration are directly accessible without entrance audio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /^BVM$/ })).toBeVisible();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  for (const path of ['/login', '/register', '/forgot-password']) {
    await page.goto(path);
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.locator('audio')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(/WELCOME TO BVM|Enter Campus/i);
  }
  await page.route('**/api/introduction',r=>r.fulfill({json:{completed:true}}));
  await page.goto('/enter');
  await page.getByRole('link', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('illustrated BVM entrance leads to both email choices on desktop and mobile', async ({ page }) => {
  await page.route('**/api/introduction',r=>r.fulfill({json:{completed:true}}));
  for (const [width, height] of [
    [1672, 941],
    [1508, 682],
    [390, 844],
    [320, 640],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByText('BVM · ANAND')).toBeVisible();
    const enter = page.getByRole('link', { name: 'ENTER CAMPUS', exact: true });
    await expect(enter).toBeInViewport();
    await enter.click();
    await expect(page).toHaveURL(/\/enter$/);
    await expect(page.getByLabel('Step 2 of 2')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in', exact: true })).toHaveAttribute('href', '/login');
    const signup = page.getByRole('link', { name: /Sign up with BVM email/ });
    await expect(signup).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await signup.click();
    await expect(page.getByText(/BVM student email or a personal address/)).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await page.goBack();
    await page.getByLabel('Back to campus entrance').click();
    await expect(page.getByRole('heading', { level: 1, name: 'BVM', exact: true })).toBeVisible();
  }
});
