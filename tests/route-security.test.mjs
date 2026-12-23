import test from 'node:test';import assert from 'node:assert/strict';import {readdirSync,readFileSync} from 'node:fs';import {join,relative} from 'node:path';
const root=join(process.cwd(),'src/app/api');
function walk(dir){return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(dir,entry.name)):entry.name==='route.ts'?[join(dir,entry.name)]:[])}
// Auth owns credential verification, restore verifies a deleted user's signed cookie,
// account status verifies a signed session but must remain readable during temporary suspension,
// cron has a secret, and health exposes only redacted public status.
// Version is intentionally public for pre-login PWA update detection; its exact response is checked below.
const special=new Set(['auth/route.ts','account/restore/route.ts','account/status/route.ts','cron/cleanup/route.ts','integrations/health/route.ts','version/route.ts']);
test('API route sources retain auth and origin-check markers',()=>{const files=walk(root);assert.ok(files.length>=58);for(const file of files){const path=relative(root,file).replaceAll('\\','/'),source=readFileSync(file,'utf8');if(!special.has(path))assert.match(source,/\b(?:guard|session)\s*\(/,path);if(/export\s+(?:async\s+)?function\s+(?:POST|PATCH|PUT|DELETE)\b/.test(source))assert.match(source,/write\s*:\s*true|sameOrigin\s*\(/,path);assert.doesNotMatch(source,/JSON\.stringify\(error\b|error\.stack\b/,path)}});

test('normal auth does not require retired onboarding but retains origin, OTP and account guards',()=>{const source=readFileSync(join(root,'auth/route.ts'),'utf8');const session=readFileSync(join(process.cwd(),'src/lib/server/session.ts'),'utf8');const moderation=readFileSync(join(process.cwd(),'src/lib/core/account-moderation.ts'),'utf8');assert.match(source,/sameOrigin\(request\)/);assert.match(source,/authThrottle\(request/);assert.match(source,/data\.used\|\|data\.verified\|\|data\.expires<=now/);assert.match(source,/data\.proofHash!==digest\(proof\)/);assert.match(source,/decoded\.email_verified/);assert.match(source,/revokeRefreshTokens/);assert.match(session,/verifySessionCookie\(cookie,true\)/);assert.match(session,/verified\.email_verified/);assert.match(session,/sessionRevoked\(cookie\)/);assert.match(session,/resolveAccountModerationState\(profile\.data\(\)!,Date\.now\(\)\)/);assert.match(moderation,/profile\.suspendedAt/);assert.match(moderation,/profile\.moderation\?\.status==='temporary'/);assert.doesNotMatch(source+session,/introCompleted\(|pendingRules\(/);assert.doesNotMatch(session,/ensureReferralCode\(|settleReferral\(/)});

test('account status is available to verified temporarily suspended users only',()=>{const source=readFileSync(join(root,'account/status/route.ts'),'utf8');assert.match(source,/verifiedSession\(req\.cookies\.get\('cc_session'\)\?\.value\)/);assert.match(source,/if\(!identity\)/);assert.match(source,/suspensionEndsAt/);assert.match(source,/publicReason/);assert.match(source,/safeHeaders/)});

test('public PWA version endpoint exposes only build identity and forbids caching',()=>{
 const source=readFileSync(join(root,'version/route.ts'),'utf8');
 assert.match(source,/^import \{pwaVersion\} from '@\/lib\/core\/pwa-version';\s*export const dynamic='force-dynamic';\s*export function GET\(\)\{return Response\.json\(\{version:pwaVersion\(\)\},\{headers:\{'Cache-Control':'no-store, max-age=0, must-revalidate','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'\}\}\)\}\s*$/);
 const version=readFileSync(join(process.cwd(),'src/lib/core/pwa-version.ts'),'utf8');
 assert.match(version,/export function pwaVersion\(\)\{return process\.env\.VERCEL_GIT_COMMIT_SHA\|\|process\.env\.VERCEL_DEPLOYMENT_ID\|\|'local'\}\s*$/);
 assert.deepEqual([...version.matchAll(/process\.env\.([A-Z_]+)/g)].map(m=>m[1]),['VERCEL_GIT_COMMIT_SHA','VERCEL_DEPLOYMENT_ID']);
 assert.doesNotMatch(source,/\b(?:POST|PATCH|PUT|DELETE)\b/);
});
