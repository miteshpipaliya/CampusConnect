import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const intro=JSON.parse(readFileSync('public/data/introduction-timings.json','utf8'));
const rules=JSON.parse(readFileSync('public/data/rules-timings.json','utf8'));
for(const clip of [intro,...rules]){
 const path='public'+(clip.audio??'/audio/rules/'+clip.name+'.mp3');
 test('original recording matches synchronized captions for '+path,()=>{
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),clip.sha256);
  assert.ok(clip.words.length>0);
  assert.ok(clip.words.every(w=>w.start>=0&&w.end>=w.start&&w.word.length>0));
 });
}
