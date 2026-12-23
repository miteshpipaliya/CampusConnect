import test from 'node:test';import assert from 'node:assert/strict';import {relationshipStatuses,relationshipVisibilities,isAllowedEmail} from '../src/lib/student-email.ts';
test('profile privacy preferences stay compatible without institutional email parsing',()=>{assert.deepEqual(relationshipStatuses,['Single','In Relationship','Engaged','Married','Situationship']);assert.deepEqual(relationshipVisibilities,['campus','followers','me']);assert.equal(isAllowedEmail('person@gmail.com'),true)});

import {bvmMailbox} from '../src/lib/student-email.ts';
test('the eight historical BVM codes identify mailboxes, including mixed case and eight digit IDs',()=>{
 for(const code of ['cp','el','ec','it','me','cl','ee','pr']){
  const box=bvmMailbox(' 26'+code.toUpperCase()+'12345678@BVMENGINEERING.AC.IN ',2026);
  assert.equal(box?.year,2026);assert.equal(box?.code,code);
 }
});
test('other valid addresses are never given a BVM student label',()=>{
 for(const email of ['friend@gmail.com','alumni@bvmengineering.ac.in','26ee123@bvmengineering.ac.in.example.org','26qq123@bvmengineering.ac.in','26ee12@bvmengineering.ac.in','29ee123@bvmengineering.ac.in','26ee123+test@bvmengineering.ac.in']){
  assert.ok(isAllowedEmail(email));assert.equal(bvmMailbox(email,2026),null);
 }
});
