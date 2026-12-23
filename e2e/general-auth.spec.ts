import { test, expect, type Page } from '@playwright/test';
test.use({ serviceWorkers: 'block' });
type Action = {
  action: string;
  email?: string;
  code?: string;
  password?: string;
  profile?: { name: string; handle: string; acceptTerms: boolean; acknowledgePrivacy: boolean };
};
async function fixture(page: Page, existing = false) {
  const actions: Action[] = [];
  let signedIn = false;
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/version') return route.continue();
    if (path === '/api/auth' && route.request().method() === 'POST') {
      const action = route.request().postDataJSON() as Action;
      actions.push(action);
      if (action.action === 'requestOtp')
        return route.fulfill({ json: { ok: true, message: 'A six-digit verification code was sent.' } });
      if (action.action === 'verifyOtp')
        return route.fulfill(
          action.code === '123456'
            ? { json: { ok: true, needsProfile: !existing, email: action.email } }
            : { status: 400, json: { error: 'Incorrect code. Please try again' } },
        );
      if (action.action === 'loginPassword' && action.password !== 'example-password-123')
        return route.fulfill({ status: 401, json: { error: 'Invalid email or password' } });
      if (action.action === 'finishOtp' && action.profile?.handle === 'taken.name')
        return route.fulfill({ status: 409, json: { error: 'Username already taken. Choose another' } });
      if (action.action === 'finishOtp' || action.action === 'loginPassword') {
        signedIn = true;
        return route.fulfill({ json: { ok: true } });
      }
    }
    if (path === '/api/auth')
      return route.fulfill(
        signedIn
          ? {
              json: {
                user: { uid: 'fake-test-account', profile: { handle: 'demo.person', avatarMediaId: null } },
              },
            }
          : { status: 401, json: { error: 'Sign in required' } },
      );
    const data =
      path === '/api/notifications/summary'
        ? { unread: 0, unreadMessages: 0 }
        : path === '/api/posts'
          ? { posts: [], nextCursor: null }
          : path === '/api/stories/tray'
            ? { groups: [] }
            : path === '/api/suggestions'
              ? { members: [] }
              : path === '/api/chat'
                ? { conversations: [] }
                : path === '/api/settings'
                  ? { settings: { theme: 'dark' } }
                  : {};
    return route.fulfill({ status: path === '/api/chat/token' ? 403 : 200, json: data });
  });
  return actions;
}
test('general email registration completes OTP, profile, consent and password without audio (mocked backend)', async ({
  page,
}) => {
  const actions = await fixture(page);
  await page.goto('/register');
  await page.getByLabel('Email address').fill('example.user@gmail.com');
  await page.getByRole('button', { name: 'Send verification code' }).click();
  await page.getByLabel('Verification code', { exact: true }).fill('111111');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page.locator('.auth-form').getByRole('alert')).toContainText('Incorrect code');
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await page.getByLabel('Full name').fill('Demo Person');
  await page.getByLabel('Username').fill('demo.person');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByLabel('Confirm password').fill('example-password-123');
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator('.cc-app')).toBeVisible();
  expect(actions.map((a) => a.action)).toEqual(['requestOtp', 'verifyOtp', 'verifyOtp', 'finishOtp']);
  expect(actions.at(-1)?.profile).toEqual({
    name: 'Demo Person',
    handle: 'demo.person',
    acceptTerms: true,
    acknowledgePrivacy: true,
    campus: {
      degree: '',
      branch: '',
      admissionYear: null,
      division: '',
      academicVisibility: 'me',
      relationshipStatus: '',
      relationshipVisibility: 'me',
    },
  });
  await expect(page.locator('.cc-rules-dialog')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Leaderboard', exact: true })).toHaveCount(0);
});
test('existing user login rejects wrong password and then opens home (mocked backend)', async ({ page }) => {
  const actions = await fixture(page, true);
  await page.goto('/login');
  await page.getByLabel('Email address').fill('person@outlook.com');
  await page.locator('input[name=password]').fill('incorrect-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('.auth-form').getByRole('alert')).toContainText('Invalid email or password');
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.locator('input[name=password]')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(actions.map((a) => a.action)).toEqual(['loginPassword', 'loginPassword']);
});
test('existing account password reset uses verified OTP (mocked backend)', async ({ page }) => {
  const actions = await fixture(page, true);
  await page.goto('/forgot-password');
  await page.getByLabel('Email address').fill('person@example.com');
  await page.getByRole('button', { name: 'Send verification code' }).click();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByLabel('Confirm password').fill('example-password-123');
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(actions.map((a) => a.action)).toEqual(['requestOtp', 'verifyOtp', 'finishOtp']);
  expect(actions.at(-1)?.profile).toBeUndefined();
});
test('BVM entrance keeps social feeds private and does not require listening', async ({
  page,
  request,
}, testInfo) => {
  const forbidden: string[] = [];
  page.on('request', (req) => {
    const p = new URL(req.url()).pathname;
    if (/^\/api\/(posts|stories|reels|referrals|leaderboard|rules-onboarding)(\/|$)/.test(p))
      forbidden.push(p);
  });
  await page.goto('/');
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('heading', { level: 1, name: /^BVM$/ })).toBeVisible();
    await expect(page.locator('audio')).toHaveJSProperty('paused', true);
    await expect(page.getByRole('link', { name: 'ENTER CAMPUS' })).toHaveAttribute('href', '/enter');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: testInfo.outputPath('landing-' + width + '.png'), fullPage: true });
  }
  expect(forbidden).toEqual([]);
  expect(await (await request.get('/api/introduction')).json()).toEqual({ completed: false });
  expect((await request.get('/api/rules-onboarding')).status()).toBe(401);
});

test('duplicate username allows verified registration to recover (mocked backend)', async ({ page }) => {
  const actions = await fixture(page);
  await page.goto('/register');
  await page.getByLabel('Email address').fill('example.user@gmail.com');
  await page.getByRole('button', { name: 'Send verification code' }).click();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await page.getByLabel('Full name').fill('Demo Person');
  await page.getByLabel('Username').fill('taken.name');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByLabel('Confirm password').fill('different-password-123');
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page.locator('.auth-form').getByRole('alert')).toContainText('Passwords do not match');
  expect(actions.map((a) => a.action)).toEqual(['requestOtp', 'verifyOtp']);
  await page.getByLabel('Confirm password').fill('example-password-123');
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page.locator('.auth-form').getByRole('alert')).toContainText('Username already taken');
  await page.getByRole('button', { name: 'Back to profile' }).click();
  await page.getByLabel('Username').fill('demo.person');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page).toHaveURL(/\/home$/);
  expect(actions.map((a) => a.action)).toEqual(['requestOtp', 'verifyOtp', 'finishOtp', 'finishOtp']);
  expect(actions.at(-1)?.profile?.handle).toBe('demo.person');
});

test('account shortcuts and password recovery retain direct links', async ({ page }) => {
  for (const [query, path] of [
    ['login', 'login'],
    ['register', 'register'],
    ['reset', 'forgot-password'],
  ] as const) {
    await page.goto('/?auth=' + query);
    await expect(page).toHaveURL(new RegExp('/' + path + '$'));
    await expect(page.getByLabel('Email address')).toBeVisible();
  }
  await page.goto('/login');
  await page.getByLabel('Email address').fill('person@example.org');
  await page.locator('input[name=password]').fill('not-a-retained-password');
  await page.getByRole('button', { name: /Set or reset/ }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveValue('person@example.org');
  await page.getByRole('button', { name: 'Back to password login' }).click();
  await expect(page.locator('input[name=password]')).toHaveValue('');
});
test('entrance keeps the desktopui artwork and single entry link at all widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const width of [1920, 1440, 1280, 1101, 1024, 768, 700, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.cc-campus-entry .cc-campus-scene-image')).toHaveAttribute(
      'src',
      /welcome-scene.png/,
    );
    await expect(page.getByRole('link')).toHaveCount(1);
    await expect(page.locator('.cc-campus-entry-script')).toHaveText('Your Campus. Your Community.');
    await expect(page.getByRole('link', { name: 'ENTER CAMPUS' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
});
test('public feature details still link to registration', async ({ page }) => {
  await page.goto('/features#posts');
  await expect(page).toHaveURL(/\/features#posts$/);
  await expect(page.getByRole('heading', { name: 'Posts', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3 })).toHaveCount(10);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
  await page.getByRole('link', { name: 'Get started', exact: true }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByLabel('Email address')).toBeVisible();
});

test('phone registration with a BVM mailbox uses the shared OTP and consent form', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const calls = await fixture(page);
  await page.goto('/register');
  await page.screenshot({ path: testInfo.outputPath('phone-register.png') });
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await fits();
  await page.getByLabel('Email address').fill('26ee123@bvmengineering.ac.in');
  await page.getByRole('button', { name: 'Send verification code' }).click();
  await expect(page.getByRole('button', { name: /Resend code in/ })).toBeDisabled();
  await fits();
  await page.getByLabel('Verification code', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify code' }).click();
  await expect(page.getByText('BVM student email verified.', { exact: true })).toBeVisible();
  await page.getByLabel('Full name').fill('Student Tester');
  await page.getByLabel('Username').fill('student.tester');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Branch', exact: true })).toHaveValue(
    'Electronics Engineering',
  );
  await expect(page.getByLabel('Admission year')).toHaveValue('2026');
  await page.getByLabel('Division').fill('A-1');
  await page.getByLabel('Relationship status').selectOption('Single');
  await expect(page.getByLabel('Relationship visibility')).toHaveValue('me');
  await page.getByLabel('Academic visibility').selectOption('followers');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await fits();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByLabel('Confirm password').fill('example-password-123');
  await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
  await expect(page.getByRole('heading', { name: 'Account created' })).toBeVisible();
  await expect(page).toHaveURL(/\/home$/);
  expect(calls.map((c) => c.action)).toEqual(['requestOtp', 'verifyOtp', 'finishOtp']);
  expect(calls.at(-1)?.profile).toMatchObject({
    campus: {
      degree: 'BTech',
      branch: 'Electronics Engineering',
      division: 'A-1',
      admissionYear: 2026,
      relationshipStatus: 'Single',
      relationshipVisibility: 'me',
      academicVisibility: 'followers',
    },
  });
});
test('BugBoy recordings start paused and can be played, paused and changed', async ({ page }) => {
  await fixture(page, true);
  await page.route('**/api/leaderboard**', (r) =>
    r.fulfill({
      json: {
        competition: null,
        competitions: [],
        rows: [],
        podium: [],
        me: { rank: null, count: 0, lifetime: 0, needed: 0 },
        serverNow: Date.now(),
      },
    }),
  );
  await page.goto('/login');
  await page.getByLabel('Email address').fill('example@example.org');
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/leaderboard');
  await page.getByText('Hear BugBoy’s referral challenge').click();
  const audio = page.locator('audio');
  await expect(audio).toHaveAttribute('controls', '');
  await expect(audio).toHaveJSProperty('paused', true);
  await expect(audio).toHaveAttribute('src', '/audio/rules/reffer-clng.mp3');
  await audio.evaluate((a: HTMLAudioElement) => a.play());
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
  await audio.evaluate((a: HTMLAudioElement) => a.pause());
  await expect(audio).toHaveJSProperty('paused', true);
  await page.getByLabel('BugBoy recording').selectOption('introduction');
  await expect(audio).toHaveJSProperty('paused', true);
  await expect(audio).toHaveAttribute('src', '/audio/introduction.mp3');
  await page.getByText('Read transcript').click();
  await expect(page.getByText(/Welcome to CampusConnect! I'm BugBoy/).last()).toBeVisible();
});
test('missing BugBoy recording leaves account creation accessible', async ({ page }) => {
  await page.route('**/audio/introduction.mp3*', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'ENTER CAMPUS' }).click();
  await expect(page.getByRole('button', { name: 'Retry introduction' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue to account options' }).click();
  await page.getByRole('link', { name: 'Sign up with BVM email' }).click();
  await expect(page.getByLabel('Email address')).toBeVisible();
});
test('community opens a tagged composer and stories can be paused and resumed', async ({ page }) => {
  await fixture(page, true);
  await page.route('**/api/stories/tray', (route) =>
    route.fulfill({
      json: {
        groups: [
          {
            handle: 'campus.friend',
            name: 'Campus friend',
            isMine: false,
            avatarUrl: null,
            stories: [
              {
                id: 'campusstory001',
                mediaUrl: '/campus/day.webp',
                caption: 'From the quad',
                contentType: 'image/webp',
                createdAt: Date.now(),
                expiresAt: Date.now() + 86400000,
                isMine: false,
              },
            ],
          },
        ],
      },
    }),
  );
  await page.goto('/login');
  await page.getByLabel('Email address').fill('demo@example.org');
  await page.locator('input[name=password]').fill('example-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.locator('a[href="/stories/campus.friend"]').first().click();
  await page.getByRole('button', { name: 'Pause story' }).click();
  await expect(page.getByRole('img', { name: 'From the quad' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume story' }).click();
  await page.getByRole('link', { name: 'Close stories' }).click();
  await page.route('**/api/explore/tags/bvmtech**', (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.goto('/communities');
  await page.getByRole('link', { name: /Coding & robotics/ }).click();
  await expect(page.getByText('No accessible campus posts yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Share a Reel' }).click();
  await expect(page.getByRole('textbox', { name: 'Caption', exact: true })).toHaveValue('#bvmtech ');
});
