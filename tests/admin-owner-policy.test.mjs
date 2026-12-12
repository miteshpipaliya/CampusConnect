import test from 'node:test';
import assert from 'node:assert/strict';
import {ownerAllowed} from '../src/lib/core/admin-owner-policy.ts';

const config={uid:'owner-uid',email:'owner@example.com'};
const identity={uid:'owner-uid',email:'OWNER@example.com',emailVerified:true,disabled:false,admin:true};

test('allows the configured, verified, enabled owner with the admin claim',()=>{
 assert.equal(ownerAllowed(identity,config),true);
});

test('rejects a missing Firebase email without granting access',()=>{
 const withoutEmail={uid:identity.uid,emailVerified:identity.emailVerified,disabled:identity.disabled,admin:identity.admin};
 assert.equal(ownerAllowed(withoutEmail,config),false);
});

test('rejects a different UID or email',()=>{
 assert.equal(ownerAllowed({...identity,uid:'another-uid'},config),false);
 assert.equal(ownerAllowed({...identity,email:'other@example.com'},config),false);
});

test('rejects unverified, disabled, or non-admin identities',()=>{
 assert.equal(ownerAllowed({...identity,emailVerified:false},config),false);
 assert.equal(ownerAllowed({...identity,disabled:true},config),false);
 assert.equal(ownerAllowed({...identity,admin:false},config),false);
});

test('fails closed when owner configuration is missing',()=>{
 assert.equal(ownerAllowed(identity,{}),false);
});
