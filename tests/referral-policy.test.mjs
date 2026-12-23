import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCode,normalizeCode,referralInvite,signAttribution,readAttribution,studentDigest,isOpen,inCompetition,compareRank,LINK_TTL,ONBOARDING_TTL} from '../src/lib/core/referral-policy.ts';
import {bvmMailbox} from '../src/lib/student-email.ts';
const key='test-only-referral-signature-fixture-32-characters',now=1795616000000;
test('short random codes are mixed alphanumeric; legacy codes remain valid',()=>{const codes=Array.from({length:2000},generateCode);for(const code of codes){assert.match(code,/^CC-[A-Z0-9]{4}$/);assert.match(code.slice(3),/[A-Z]/);assert.match(code.slice(3),/[0-9]/);assert.equal(normalizeCode(' '+code.toLowerCase()+' '),code)}assert.equal(normalizeCode('CC-'+'A'.repeat(32)),'CC-'+'A'.repeat(32));for(const bad of ['','CC-123','../../users','student@example.com','CC-'+'Z'.repeat(32)])assert.equal(normalizeCode(bad),null)});
test('signed link attribution survives navigation but rejects tampering, other keys and expiration',()=>{const code=generateCode(),token=signAttribution(code,key,now);assert.deepEqual(readAttribution(token,key,now+1000),{code,expiresAt:now+LINK_TTL});assert.equal(readAttribution(token.replace(code,code==='CC-A1B2'?'CC-X9Y8':'CC-A1B2'),key,now),null);assert.equal(readAttribution(token,key+'x',now),null);assert.equal(readAttribution(token,key,now+LINK_TTL),null);assert.equal(readAttribution(token+'.x',key,now),null);assert.equal(readAttribution(undefined,key,now),null)});
test('email ledger is normalized and keyed, and personal emails never qualify as BVM',()=>{assert.equal(studentDigest(' 26CP123@BVMENGINEERING.AC.IN ',key),studentDigest('26cp123@bvmengineering.ac.in',key));assert.notEqual(studentDigest('26cp123@bvmengineering.ac.in',key),studentDigest('26cp123@bvmengineering.ac.in',key+'x'));assert.ok(bvmMailbox('26cp123@bvmengineering.ac.in',2026));assert.equal(bvmMailbox('tester@example.com'),null)});
test('only newly recorded pending onboarding can submit and it expires',()=>{assert.equal(isOpen('pending',now+ONBOARDING_TTL,now),true);for(const status of [undefined,'applied','skipped','closed'])assert.equal(isOpen(status,now+ONBOARDING_TTL,now),false);assert.equal(isOpen('pending',now,now),false)});
test('competition time bounds and finalization preserve separate scoring',()=>{const c={status:'active',startAt:now,endAt:now+100};assert.equal(inCompetition(c,now-1),false);assert.equal(inCompetition(c,now),true);assert.equal(inCompetition(c,now+99),true);assert.equal(inCompetition(c,now+100),false);assert.equal(inCompetition({...c,status:'finalized'},now),false)});
test('ranking uses count, earliest reached time and deterministic final tie breaker',()=>{const rows=[{id:'c',count:2,reachedAt:12},{id:'b',count:3,reachedAt:20},{id:'a',count:3,reachedAt:20},{id:'d',count:3,reachedAt:10}];assert.deepEqual(rows.sort(compareRank).map(x=>x.id),['d','a','b','c'])});

test('already shared long links and their signed cookies remain compatible',()=>{const old='CC-'+'AB12'.repeat(8);assert.equal(readAttribution(signAttribution(old,key,now),key,now+1)?.code,old)});

test('canonical short code and shared URL stay synchronized',()=>{for(let i=0;i<100;i++){const code=generateCode(),invite=referralInvite('https://campusconnectbvm.online',code);assert.equal(invite.code,code);assert.equal(new URL(invite.link).pathname,'/r/'+code)}assert.deepEqual(referralInvite('https://campusconnectbvm.online','CC-'+'AB12'.repeat(8)),{code:null,link:null});assert.deepEqual(referralInvite('https://campusconnectbvm.online',null),{code:null,link:null})});

import {createHmac} from 'node:crypto';
test('existing pre-restoration signed cookies stay valid, simultaneous visits have independent tokens',()=>{
 const value='CC-A4E6.'+(now+LINK_TTL);
 const token=value+'.'+createHmac('sha256',key).update('referral-link:'+value).digest('hex');
 assert.equal(readAttribution(token,key,now)?.code,'CC-A4E6');
 assert.notEqual(signAttribution('CC-A4E6',key,now),signAttribution('CC-A4E6',key,now));
});
test('known personal aliases cannot double count but unrelated addresses remain distinct',()=>{
 for(const [a,b] of [['a.li.ce+club@googlemail.com','alice@gmail.com'],['club+news@outlook.com','club@outlook.com']])assert.equal(studentDigest(a,key),studentDigest(b,key));
 assert.notEqual(studentDigest('c.lub@example.org',key),studentDigest('club@example.org',key));
});
