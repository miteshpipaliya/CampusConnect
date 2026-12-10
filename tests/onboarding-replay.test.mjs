import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RULES_VERSION,rulesStatus} from '../src/lib/core/rules-onboarding.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('replay resets the current rules version to the first clip',()=>{
 assert.deepEqual(rulesStatus({rulesOnboarding:{version:RULES_VERSION,next:0}}),{required:true,step:0});
});
test('onboarding replay is authenticated, scoped to the signed identity, and clears the introduction proof',()=>{
 const source=read('src/app/api/auth/route.ts');
 const action=source.slice(source.indexOf("if(action==='replayOnboarding')"),source.indexOf("if(action==='logout')"));
 assert.match(source,/if\(!sameOrigin\(request\)\)/);
 assert.match(action,/await session\(request\)/);
 assert.match(action,/if\(!user\|\|!cookie\)return errorResponse\(401/);
 assert.match(action,/resetOnboardingSession\(user.uid,cookie\)/);
 assert.match(action,/clearSession\(response\)/);
 assert.match(action,/response.cookies.set\(INTRO_COOKIE,''.*maxAge:0/);
 assert.doesNotMatch(action,/getUserByEmail|deleteUser|raw as/);
});
test('replay transaction preserves identity, content and referral state',()=>{
 const source=read('src/lib/server/session.ts');
 const body=source.slice(source.indexOf('export async function resetOnboardingSession'),source.indexOf('export async function session(request'));
 assert.match(body,/runTransaction/);
 assert.match(body,/collection\('users'\).doc\(uid\)/);
 assert.match(body,/collection\('revokedSessions'\).doc\(digest\(cookie\)\)/);
 assert.match(body,/tx.update\(profile,\{rulesOnboarding:\{version:RULES_VERSION,next:0\},introductionVersion:FieldValue.delete\(\),introductionCompleted:FieldValue.delete\(\),introductionCompletedAt:FieldValue.delete\(\)\}\)/);
 assert.match(body,/tx.set\(revocation,/);
 assert.doesNotMatch(body,/tx.delete\(|deleteUser|collection\('posts'\)|collection\('reels'\)/);
});
