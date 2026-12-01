import test from 'node:test';import assert from 'node:assert/strict';import {installPlatform,installSteps} from '../src/lib/client/pwa-install-device.ts';
test('installation instructions cover Android, iPhone, iPad desktop UA, Mac, Windows and embedded browsers',()=>{
 for(const [ua,platform,touches,expected] of [
 ['Mozilla Android Chrome','Linux',5,'android'],['Mozilla iPhone Safari','iPhone',5,'ios'],['Mozilla Macintosh Safari','MacIntel',5,'ios'],['Mozilla Macintosh Safari','MacIntel',0,'mac-safari'],['Mozilla Windows Chrome Safari','Win32',0,'desktop'],['Mozilla Macintosh Chrome Safari','MacIntel',0,'desktop'],['Mozilla Android Instagram','Linux',5,'embedded']
 ]){assert.equal(installPlatform(ua,platform,touches),expected);assert.ok(installSteps(expected).length>=3)}
});
test('iOS does not promise a native installation prompt',()=>{assert.ok(installSteps('ios').join(' ').includes('Add to Home Screen'));assert.ok(installSteps('mac-safari').join(' ').includes('Add to Dock'))});
