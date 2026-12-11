import test from 'node:test';
import assert from 'node:assert/strict';
import {isAllowedEmail,validateHandle,validateBio,nameTokens} from '../src/lib/core/identity.ts';

test('profile email validation accepts general providers',()=>{
 assert.equal(isAllowedEmail('person@university.edu'),true);
 assert.equal(isAllowedEmail('someone@gmail.com'),true);
 assert.equal(isAllowedEmail('invalid'),false);
});
test('username and bio validation rejects malformed profile fields',()=>{
 assert.equal(validateHandle('Student_24'),true);
 assert.equal(validateHandle('x'),false);
 assert.equal(validateHandle('a..b'),false);
 assert.equal(validateBio('a'.repeat(150)),true);
 assert.equal(validateBio('a'.repeat(151)),false);
});
test('name tokens are normalized and deduplicated',()=>assert.deepEqual(nameTokens('Mitesh Mitesh Pipaliya'),['mitesh','pipaliya']));
