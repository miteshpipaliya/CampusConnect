// Run after npm run build with the two loopback Firebase emulators in docs/REFERRALS.md.
// Real Next routes, Firebase Auth and Firestore. Mail is captured in memory only.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID, randomBytes, generateKeyPairSync, createHmac } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import next from 'next';

const projectId = 'demo-campusconnect',
  run = randomBytes(4).toString('hex');
const ownerUid = 'owner-' + run,
  ownerEmail = run + '@example.net';
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
Object.assign(process.env, {
  NODE_ENV: 'production',
  NEXT_TELEMETRY_DISABLED: '1',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8188',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9199',
  FIREBASE_PROJECT_ID: projectId,
  FIREBASE_CLIENT_EMAIL: 'test@demo-campusconnect.iam.gserviceaccount.com',
  FIREBASE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  NEXT_PUBLIC_FIREBASE_API_KEY: 'demo',
  ADMIN_OWNER_UID: ownerUid,
  ADMIN_OWNER_EMAIL: ownerEmail,
  OTP_SIGNING_SECRET: randomBytes(32).toString('hex'),
  RESEND_API_KEY: 'emulator',
  RESEND_FROM_EMAIL: 'campus@example.test',
  OPEN_REGISTRATION_ENABLED: 'true',
  R2_ENDPOINT: 'https://test.r2.cloudflarestorage.com',
  R2_ACCOUNT_ID: 'test',
  R2_BUCKET_NAME: 'test',
  R2_ACCESS_KEY_ID: 'test',
  R2_SECRET_ACCESS_KEY: 'test',
  FCM_PUSH_ENABLED: 'false',
  STREAM_CLIENT_TOKENS_ENABLED: 'false',
  STREAM_API_KEY: '',
  STREAM_API_SECRET: '',
});
const nativeFetch = globalThis.fetch;
const mail = new Map();
globalThis.fetch = async (input, opts) => {
  const url = new URL(input.url ?? input);
  if (url.hostname === 'api.resend.com') {
    const body = JSON.parse(opts.body);
    assert.equal(url.pathname, '/emails');
    assert.equal(body.to.length, 1);
    const code = body.text.match(/code is (\d{6})\./)?.[1];
    assert.ok(code);
    mail.set(body.to[0], code);
    return Response.json({ id: randomUUID() });
  }
  if (url.hostname === 'identitytoolkit.googleapis.com') {
    return nativeFetch(
      'http://127.0.0.1:9199/identitytoolkit.googleapis.com' + url.pathname + '?key=demo',
      opts,
    );
  }
  if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost')
    throw Error('Unexpected external request');
  return nativeFetch(input, opts);
};
const app = initializeApp({ projectId }, 'campus-test'),
  db = getFirestore(app),
  auth = getAuth(app);
const hostname = 'localhost',
  port = 3187,
  origin = 'http://' + hostname + ':' + port;
const site = next({ dev: false, hostname, port });
await site.prepare();
const server = createServer(site.getRequestHandler());
await new Promise((resolve) => server.listen(port, hostname, resolve));
after(async () => {
  server.closeAllConnections();
  server.close();
  await site.close();
  await deleteApp(app);
  globalThis.fetch = nativeFetch;
});
const password = 'local-only-' + run;
let clientNumber = 0;
function client(email) {
  const ip = '192.0.2.' + ++clientNumber;
  const cookies = new Map();
  async function call(path, body, expected = 200, method = body ? 'POST' : 'GET') {
    const res = await nativeFetch(origin + path, {
      method,
      redirect: 'manual',
      headers: {
        origin,
        'x-vercel-forwarded-for': ip,
        'Content-Type': 'application/json',
        cookie: [...cookies].map(([k, v]) => k + '=' + v).join('; '),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const line of res.headers.getSetCookie()) {
      const [name, value] = line.split(';')[0].split('=');
      if (value) {
        assert.match(line, /HttpOnly/);
        assert.match(line, /SameSite=lax/i);
        assert.match(line, /Secure/);
        cookies.set(name, value);
      } else cookies.delete(name);
    }
    const data = await res.json().catch(() => ({}));
    assert.equal(
      res.status,
      expected,
      method + ' ' + path + ' ' + (body?.action ?? '') + ' ' + res.status + ' ' + (data.error ?? ''),
    );
    return data;
  }
  const action = (name, data = {}, expected) => call('/api/auth', { action: name, email, ...data }, expected);
  const request = (purpose = 'register', status) => action('requestOtp', { purpose }, status);
  const verify = (status, code = mail.get(email)) => action('verifyOtp', { code }, status);
  const finish = (profile, status) => action('finishOtp', { password, profile }, status);
  const challenge = db
    .collection('emailOtpChallenges')
    .doc(createHmac('sha256', process.env.OTP_SIGNING_SECRET).update(email).digest('hex'));
  const handle = 'student' + clientNumber + run;
  const profile = { name: 'Test student', handle, acceptTerms: true, acknowledgePrivacy: true };
  async function register() {
    await request();
    assert.ok(mail.has(email));
    assert.equal((await verify()).needsProfile, true);
    assert.equal((await finish(profile)).registered, true);
    const { user } = await call('/api/auth');
    assert.equal(user.email, email);
    assert.equal(user.admin, false);
    return user.uid;
  }
  return { email, cookies, call, action, request, verify, finish, challenge, profile, handle, register };
}
const first = client('26ee' + String(Date.now()).slice(-8) + '@bvmengineering.ac.in');
const gmail = client('invite' + run + '@gmail.com'),
  outlook = client(run + '@outlook.com');
let uid, code, second, secondUid;
test('BVM OTP creates a session, derives department and reserves a unique code', async () => {
  uid = await first.register();
  const doc = (await db.doc('users/' + uid).get()).data();
  assert.equal(doc.verifiedInstitutionalEmail, true);
  assert.equal(doc.branch, 'Electronics Engineering');
  assert.equal(doc.emailYear, 2026);
  code = doc.referralCode;
  assert.match(code, /^CC-[A-Z0-9]{4}$/);
  assert.equal((await db.doc('referralCodes/' + code).get()).data().uid, uid);
  assert.equal((await first.call('/api/profile/me')).profile.bvmEmail, true);
});
test('new Gmail registration credits the link only after verification + profile creation', async () => {
  const stats = db.doc('referralStats/' + uid),
    visits = db.collection('referralCodes/' + code + '/visits');
  await gmail.call('/r/' + code, undefined, 307);
  assert.ok(gmail.cookies.has('cc_referral'));
  const visit = (await visits.get()).docs[0].ref;
  assert.ok((await visit.get()).data().openedAt);
  await gmail.request();
  assert.ok((await visit.get()).data().registrationStartedAt);
  const record = (await gmail.challenge.get()).data();
  assert.equal(record.code, undefined);
  assert.match(record.codeHash, /^[a-f0-9]{64}$/);
  assert.ok(!Object.values(record).includes(mail.get(gmail.email)));
  await gmail.request('register', 429);
  await gmail.verify(400, mail.get(gmail.email) === '111111' ? '222222' : '111111');
  await gmail.verify();
  await gmail.verify(400);
  assert.ok((await visit.get()).data().emailVerifiedAt);
  assert.equal((await stats.get()).exists, false);
  const proof = gmail.cookies.get('cc_otp');
  await gmail.finish({ ...gmail.profile, handle: first.handle }, 409);
  await gmail.finish(gmail.profile);
  assert.equal((await gmail.call('/api/profile/me')).profile.bvmEmail, false);
  const stages = (await visit.get()).data();
  assert.ok(stages.accountCreatedAt && stages.attributedAt);
  gmail.cookies.set('cc_otp', proof);
  await gmail.finish(gmail.profile, 403);
  assert.equal((await stats.get()).data().totalEligibleReferrals, 1);
  assert.equal((await first.call('/api/referrals')).lifetime, 1);
  assert.equal((await gmail.call('/api/referrals', { action: 'apply', code })).status, 'closed');
});
test('Outlook and Yahoo sign up and receive distinct codes', async () => {
  await outlook.register();
  const yahoo = client(run + '@yahoo.com');
  await yahoo.register();
  const codes = await Promise.all(
    [first, gmail, outlook, yahoo].map(async (c) => (await c.call('/api/referrals')).code),
  );
  assert.ok(codes.every((c) => /^CC-[A-Z0-9]{4}$/.test(c)));
  assert.equal(new Set(codes).size, 4);
});
test('manual invalid and self referrals are rejected, concurrent claims award once', async () => {
  const own = (await outlook.call('/api/referrals')).code;
  await outlook.call('/api/referrals', { action: 'apply', code: own }, 400);
  await outlook.call('/api/referrals', { action: 'apply', code: 'not-a-code' }, 400);
  await outlook.call('/api/referrals', { action: 'apply', code, count: 70 }, 400);
  const results = await Promise.all(
    [1, 2].map(() => outlook.call('/api/referrals', { action: 'apply', code })),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), ['applied', 'closed']);
  assert.equal((await first.call('/api/referrals')).lifetime, 2);
});
test('expired challenges, five wrong attempts and expired completion proofs do not create users', async () => {
  for (const kind of ['expired', 'limit', 'proof']) {
    const c = client(run + kind + '@example.org');
    await c.request();
    const wrong = mail.get(c.email) === '111111' ? '222222' : '111111';
    if (kind === 'expired') await c.challenge.update({ expires: Date.now() - 1 });
    if (kind === 'limit') for (let i = 0; i < 5; i++) await c.verify(400, wrong);
    if (kind === 'proof') {
      await c.verify();
      await c.challenge.update({ proofExpires: Date.now() - 1 });
      await c.finish(c.profile, 403);
    } else await c.verify(400);
    await assert.rejects(auth.getUserByEmail(c.email), { code: 'auth/user-not-found' });
  }
});
test('registration, recovery and login do not duplicate an existing account; logout revokes the cookie', async () => {
  await first.challenge.update({ lastSent: 0 });
  await first.request();
  await first.verify(409);
  await first.challenge.update({ lastSent: 0 });
  await first.request('reset');
  await first.verify();
  const nextPassword = password + '-updated';
  await first.action('finishOtp', { password: nextPassword });
  const old = first.cookies.get('cc_session');
  await first.action('logout');
  first.cookies.set('cc_session', old);
  await first.call('/api/auth', undefined, 401);
  await first.action('loginPassword', { password }, 401);
  await first.action('loginPassword', { password: nextPassword });
  assert.equal((await first.call('/api/auth')).user.uid, uid);
  assert.equal((await first.call('/api/referrals')).lifetime, 2);
});
test('admin requires the configured owner identity and claim for management and referrals', async () => {
  const admin = client(ownerEmail);
  await auth.createUser({ uid: ownerUid, email: ownerEmail, emailVerified: true, password });
  await db.doc('users/' + ownerUid).set({ handle: 'owner' + run, email: ownerEmail, name: 'Owner' });
  await admin.action('loginPassword', { password });
  await admin.call('/api/admin/settings', undefined, 403);
  await auth.setCustomUserClaims(ownerUid, { admin: true });
  assert.equal((await admin.call('/api/admin/settings')).ownerVerified, true);
  for (const path of ['/api/admin/settings', '/api/admin/referrals', '/api/admin/overview']) {
    await client('anonymous@example.net').call(path, undefined, 401);
    await first.call(path, undefined, 403);
    await gmail.call(path, undefined, 403);
    await admin.call(path);
  }
  await admin.call('/api/admin/referrals', {
    action: 'competition',
    title: 'Emulator challenge',
    startAt: Date.now() - 1000,
    endAt: Date.now() + 3600000,
  });
});
test('active competition awards BVM pairs only and preserves lifetime counts', async () => {
  second = client('25cp' + String(Date.now()).slice(-8) + '@bvmengineering.ac.in');
  await second.call('/r/' + code, undefined, 307);
  secondUid = await second.register();
  const personal = client(run + '@example.org');
  await personal.call('/r/' + code, undefined, 307);
  await personal.register();
  const board = await first.call('/api/leaderboard');
  assert.equal(board.me.count, 1);
  assert.equal(board.me.rank, 1);
  assert.equal(board.me.lifetime, 4);
  assert.equal((await db.doc('referrals/' + secondUid).get()).data().competitionId, board.competition.id);
});
test('tampered invitations, locked accounts and alias duplicates cannot earn credit', async () => {
  const c = client('invite' + run + '+other@gmail.com');
  await c.call('/r/' + code, undefined, 307);
  c.cookies.set('cc_referral', c.cookies.get('cc_referral') + 'x');
  await c.register();
  assert.equal((await c.call('/api/referrals', { action: 'apply', code })).status, 'closed');
  await db.doc('users/' + secondUid).update({ moderation: { status: 'permanent' } });
  await second.call('/api/referrals', undefined, 401);
  assert.equal((await first.call('/api/referrals')).lifetime, 4);
});
test('profile changes persist and respect both audiences, private accounts and the verified department', async () => {
  const { profile } = await first.call('/api/profile/settings');
  const patch = {
    name: profile.name,
    bio: 'Circuit lab',
    website: '',
    privacy: 'campus',
    campus: {
      ...profile.campus,
      division: 'a-1',
      relationshipStatus: 'Single',
      academicVisibility: 'followers',
      relationshipVisibility: 'me',
    },
  };
  const save = (body, status = 200) => first.call('/api/profile/settings', body, status, 'PATCH');
  const read = async () => (await gmail.call('/api/profile/' + first.handle)).profile;
  await save({ ...patch, campus: { ...patch.campus, branch: 'Computer Engineering' } }, 400);
  await save({ ...patch, campus: { ...patch.campus, admissionYear: 2024 } }, 400);
  await save({ ...patch, campus: { ...patch.campus, relationshipVisibility: 'public' } }, 400);
  await save({ ...patch, verifiedInstitutionalEmail: true }, 400);
  await save(patch);
  assert.equal((await first.call('/api/profile/settings')).profile.campus.division, 'A-1');
  assert.equal((await first.call('/api/profile/me')).profile.relationshipStatus, 'Single');
  assert.equal((await read()).branch, undefined);
  await gmail.call('/api/follow', { handle: first.handle });
  const follower = await read();
  assert.equal(follower.relationshipStatus, undefined);
  assert.equal(follower.branch, 'Electronics Engineering');
  assert.equal(follower.division, 'A-1');
  assert.equal(follower.email, undefined);
  assert.equal(follower.enrollmentNumber, undefined);
  patch.campus.relationshipVisibility = 'followers';
  await save(patch);
  assert.equal((await read()).relationshipStatus, 'Single');
  await gmail.call('/api/follow', { handle: first.handle }, 200, 'DELETE');
  assert.equal((await read()).relationshipStatus, undefined);
  patch.campus.relationshipVisibility = 'campus';
  patch.campus.academicVisibility = 'campus';
  await save({ ...patch, privacy: 'private' });
  assert.equal((await read()).relationshipStatus, undefined);
  assert.equal((await read()).branch, undefined);
  await save(patch);
  assert.equal((await read()).relationshipStatus, 'Single');
  const personal = {
    ...patch,
    campus: { ...patch.campus, degree: 'MTech', branch: 'Machine Design', admissionYear: 2025 },
  };
  await gmail.call('/api/profile/settings', personal, 200, 'PATCH');
  const me = (await gmail.call('/api/profile/me')).profile;
  assert.equal(me.degree, 'MTech');
  assert.equal(me.bvmEmail, false);
  assert.equal((await gmail.call('/api/auth')).user.admin, false);
});
async function listen(c, view) {
  const abort = new AbortController();
  const stream = await nativeFetch(origin + '/api/live?view=' + view, {
    headers: { cookie: 'cc_session=' + c.cookies.get('cc_session') },
    signal: AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
  });
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get('content-type'), /event-stream/);
  const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let received = '';
  async function until(message) {
    while (!received.includes(message)) {
      const { value, done } = await reader.read();
      assert.equal(done, false);
      received += value;
    }
  }
  await until('event: ready');
  return { until, read: () => received, close: () => abort.abort() };
}

test('live feeds require authentication and only send topic names to an eligible viewer', async () => {
  const anonymous = client(run + '@anonymous.test');
  await anonymous.call('/api/live?view=home', undefined, 401);
  await gmail.call('/api/live?view=invalid', undefined, 400);
  const [feed, reels] = await Promise.all([listen(gmail, 'home'), listen(gmail, 'reels')]);
  try {
    const now = Date.now();
    await db.collection('stories').add({
      authorUid: uid,
      createdAt: new Date(now),
      expiresAt: new Date(now + 60000),
      caption: 'non-follower',
    });
    await db.collection('posts').add({
      authorUid: uid,
      createdAt: new Date(now),
      type: 'reel',
      caption: 'live integration',
      archived: false,
    });
    await Promise.all([feed.until('data: posts'), reels.until('data: posts')]);
    assert.doesNotMatch(feed.read(), /stories|non-follower/);
    await gmail.call('/api/follow', { handle: first.handle });
    await db
      .collection('stories')
      .add({ authorUid: uid, createdAt: new Date(), expiresAt: new Date(now + 60000), caption: 'followed' });
    await feed.until('data: stories');
    for (const line of feed
      .read()
      .split('\n')
      .filter((l) => l.startsWith('data:')))
      assert.match(line, /^data: (connected|posts|stories)$/);
    await gmail.call('/api/follow', { handle: first.handle }, 200, 'DELETE');
  } finally {
    feed.close();
    reels.close();
  }
});
test('BVM and personal accounts can follow, publish and view posts, Reels, stories and community tags', async () => {
  const ids = {};
  assert.equal((await gmail.call('/api/follow', { handle: first.handle })).status, 'active');
  for (const purpose of ['post', 'reel', 'story']) {
    const contentType = purpose === 'reel' ? 'video/mp4' : 'image/jpeg';
    const { id: mediaId, uploadUrl } = await first.call('/api/media', {
      action: 'reserve',
      purpose,
      contentType,
      size: 5000,
      ...(purpose === 'reel' ? { durationSec: 10 } : {}),
    });
    assert.ok(uploadUrl.startsWith('https://test.r2.cloudflarestorage.com/'));
    // No remote bucket. Supply the metadata that a completed upload would persist.
    await db.doc('media/' + mediaId).update({ status: 'uploaded' });
    const story = purpose === 'story';
    const result = await first.call(
      story ? '/api/stories' : '/api/posts',
      { mediaId, caption: '#bvm sharing', ...(!story ? { type: purpose } : {}) },
      story ? 201 : 200,
    );
    assert.ok(result.id);
    ids[purpose] = result.id;
  }
  assert.ok((await gmail.call('/api/posts')).posts.some((p) => p.id === ids.post && p.mediaUrl));
  assert.ok((await gmail.call('/api/reels')).reels.some((p) => p.id === ids.reel && p.mediaUrl));
  assert.ok((await gmail.call('/api/explore/tags/bvm')).items.some((p) => p.id === ids.post));
  assert.ok(
    (await gmail.call('/api/stories/tray')).groups.some((g) =>
      g.stories.some((s) => s.id === ids.story && s.mediaUrl),
    ),
  );
  assert.equal((await gmail.call('/api/stories/' + ids.story + '/view', {})).firstView, true);
  await gmail.call('/api/posts/' + ids.reel + '/likes', {});
  await gmail.call('/api/posts/' + ids.post + '/comments', { text: 'Campus hello' });
  await gmail.call('/api/saves', { postId: ids.post });
  assert.ok((await first.call('/api/notifications')).items.length);
  await gmail.call('/api/follow', { handle: first.handle }, 200, 'DELETE');
});

test('desktop BVM signup and mobile personal invite complete through Chromium and both emulators', async () => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const signup = async (width, email, path, handle) => {
      const page = await browser.newPage({ viewport: { width, height: 850 }, serviceWorkers: 'block' });
      page.setDefaultTimeout(12000);
      await page.route('https://**/*', (route) => route.abort());
      await page.goto(origin + path);
      await page.getByLabel('Email address').fill(email);
      await page.getByRole('button', { name: 'Send verification code' }).click();
      const digit = page.getByLabel('Verification code', { exact: true });
      await digit.waitFor();
      assert.ok(mail.has(email));
      await digit.fill(mail.get(email));
      await page.getByRole('button', { name: 'Verify code' }).click();
      await page.getByLabel('Full name').fill('Campus Demo');
      await page.getByLabel('Username').fill(handle);
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      if (width > 1000) {
        await page.getByLabel('Relationship status').selectOption('Single');
        await page.getByLabel('Division').fill('B');
      }
      await page.getByRole('checkbox').nth(0).check();
      await page.getByRole('checkbox').nth(1).check();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      await page.locator('input[name=password]').fill(password);
      await page.getByLabel('Confirm password').fill(password);
      await page.getByRole('button', { name: 'Save password & enter CampusConnect' }).click();
      await page.waitForURL(origin + '/home');
      await page.locator('.cc-app').waitFor();
      await page.getByRole('button', { name: 'Play / resume audio' }).waitFor();
      await page.getByRole('button', { name: 'Listen later' }).click();
      assert.equal(await page.locator('.cc-app').getAttribute('inert'), null);
      await page.goto(origin + '/profile/me');
      await page.getByRole('link', { name: 'Referral link', exact: true }).waitFor();
      return page;
    };
    const desktop = await signup(
      1440,
      '26it' + String(Date.now()).slice(-8) + '@bvmengineering.ac.in',
      '/register',
      'desktop' + run,
    );
    await desktop.getByText(/BVM student email verified/).waitFor();
    await desktop.getByText(/Information Technology · Division B/).waitFor();
    await desktop.getByText(/Relationship: Single/).waitFor();
    await desktop.getByRole('link', { name: 'Edit profile', exact: true }).click();
    await desktop.waitForURL(origin + '/settings/edit-profile');
    await desktop
      .getByRole('combobox', { name: 'Relationship status', exact: true })
      .selectOption('In Relationship');
    await desktop.getByRole('button', { name: 'Save profile changes' }).click();
    await desktop.getByText('Your profile settings were saved.').waitFor();
    await desktop.getByRole('link', { name: 'Return to profile' }).click();
    await desktop.getByText(/Relationship: In Relationship/).waitFor();
    await desktop.getByRole('link', { name: 'Referral link', exact: true }).click();
    const invite = await desktop.getByLabel('Your referral link').inputValue();
    assert.equal(new URL(invite).origin, origin);
    const mobile = await signup(
      390,
      'mobile' + run + '@outlook.com',
      new URL(invite).pathname,
      'mobile' + run,
    );
    await mobile.getByText('Email verified', { exact: true }).waitFor();
    await mobile.getByRole('link', { name: 'Edit profile', exact: true }).click();
    await mobile.waitForURL(origin + '/settings/edit-profile');
    await mobile.getByRole('combobox', { name: 'Degree', exact: true }).selectOption('BTech');
    await mobile.getByRole('combobox', { name: 'Branch', exact: true }).selectOption('Computer Engineering');
    await mobile.getByLabel('Admission year').fill('2025');
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.getByRole('button', { name: 'Save profile changes' }).click();
    await mobile.getByText('Your profile settings were saved.').waitFor();
    await mobile.getByRole('link', { name: 'Return to profile' }).click();
    await mobile.getByText(/Computer Engineering · Entry year 2025/).waitFor();
    await mobile.getByText('Email verified', { exact: true }).waitFor();
    // The desktop receives the referral without a page reload.
    await desktop
      .locator('.cc-referral-history')
      .getByText('@mobile' + run, { exact: true })
      .waitFor();
  } finally {
    await browser.close();
  }
});

test('live Home and Reels update across accounts and logout clears the other tab', async () => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.addCookies([
      { name: 'cc_session', value: gmail.cookies.get('cc_session'), url: origin, httpOnly: true },
    ]);
    await context.route('https://**/*', (route) => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    // Observe the real EventSource in the browser, and wait for both server listeners.
    await page.addInitScript(() => {
      window.EventSource = class extends EventSource {
        constructor(url, opts) {
          super(url, opts);
          this.addEventListener('ready', () => {
            document.body.dataset.connected = url;
          });
        }
      };
    });
    await page.goto(origin + '/home');
    await page.getByRole('button', { name: 'Listen later' }).click();
    await page.waitForFunction(() => document.body.dataset.connected?.includes('view=home'));
    const publish = async (purpose) => {
      const { id } = await first.call('/api/media', {
        action: 'reserve',
        purpose,
        size: 5000,
        contentType: purpose === 'reel' ? 'video/mp4' : 'image/jpeg',
        ...(purpose === 'reel' ? { durationSec: 10 } : {}),
      });
      await db.doc('media/' + id).update({ status: 'uploaded' });
      return first.call(
        purpose === 'story' ? '/api/stories' : '/api/posts',
        { caption: purpose + run, mediaId: id, ...(purpose === 'reel' ? { type: 'reel' } : {}) },
        purpose === 'story' ? 201 : 200,
      );
    };
    await publish('post');
    await page
      .locator('.cc-feed-caption')
      .filter({ hasText: 'post' + run })
      .first()
      .waitFor();
    await gmail.call('/api/follow', { handle: first.handle });
    await publish('story');
    await page
      .locator('.cc-live-stories')
      .getByText('@' + first.handle, { exact: true })
      .waitFor();
    await page.goto(origin + '/reels');
    await page.waitForFunction(() => document.body.dataset.connected?.includes('view=reels'));
    await publish('reel');
    await page
      .locator('[data-reel-card]')
      .filter({ hasText: 'reel' + run })
      .first()
      .waitFor();
    const other = await context.newPage();
    await other.goto(origin + '/settings/log-out');
    await other.getByRole('button', { name: 'Sign out of this device' }).click();
    await page.waitForURL(origin + '/', { timeout: 6000 });
    assert.equal(await page.locator('.cc-app').count(), 0);
  } finally {
    await browser.close();
  }
});

test('community playback saves only ordered account-specific progress', async () => {
  const route = '/api/rules-onboarding';
  const guest = client('intro-' + run + '@example.org');
  await guest.call(route, undefined, 401);
  const attempt = randomUUID();
  const start = { action: 'start', step: 0, attempt };
  await guest.call(route, start, 401);
  assert.deepEqual(await outlook.call(route, start), { required: true, step: 0 });
  await outlook.call(route, { ...start, action: 'finish' }, 409);
  await outlook.call(route, { ...start, step: 1 }, 409);
  await outlook.call(route, { ...start, step: 5, action: 'complete' }, 409);
  const { user } = await outlook.call('/api/auth');
  const ref = db.doc('users/' + user.uid);
  await ref.update({ 'rulesOnboarding.stepStartedAt': Date.now() - 24000 });
  await outlook.call(route, { ...start, action: 'finish', attempt: randomUUID() }, 409);
  const finish = { ...start, action: 'finish' };
  assert.deepEqual(await outlook.call(route, finish), { required: true, step: 1 });
  assert.deepEqual(await outlook.call(route, finish), { required: true, step: 1 });
  assert.equal((await outlook.call('/api/auth')).user.rulesOnboarding.step, 1);
  assert.equal((await first.call(route)).step, 0);
});

test('signed welcome persists through password login and clears on logout', { timeout: 70000 }, async () => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    page.setDefaultTimeout(9000);
    await page.route('https://**/*', (route) => route.abort());
    await page.goto(origin + '/');
    const recording = (action) =>
      page.waitForResponse(
        (r) =>
          r.url() === origin + '/api/introduction' &&
          r.request().method() === 'POST' &&
          r.request().postDataJSON().action === action,
        { timeout: 48000 },
      );
    const started = recording('start');
    await page.getByRole('link', { name: 'ENTER CAMPUS' }).click();
    assert.equal((await started).status(), 200);
    const early = await page.evaluate(() =>
      fetch('/api/introduction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'finish' }),
      }).then((r) => r.status),
    );
    assert.equal(early, 409);
    const finished = await recording('finish');
    assert.equal(finished.status(), 200);
    assert.equal((await finished.json()).completed, true);
    await page.getByRole('link', { name: 'Log in', exact: true }).waitFor();
    await page.reload();
    await page.getByRole('link', { name: 'Log in', exact: true }).click();
    await page.getByLabel('Email address').fill(outlook.email);
    await page.locator('input[name=password]').fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL(origin + '/home');
    await page.locator('.cc-rules-dialog audio[src*="rule_one.mp3"]').waitFor({ state: 'attached' });
    const { user } = await outlook.call('/api/auth');
    assert.equal((await db.doc('users/' + user.uid).get()).data().introductionCompleted, true);
    const status = await page.evaluate(() =>
      fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      }).then((r) => r.status),
    );
    assert.equal(status, 200);
    assert.ok(
      !(await page.context().cookies()).some((c) => c.name === 'cc_intro_v3' || c.name === 'cc_session'),
    );
  } finally {
    await browser.close();
  }
});
