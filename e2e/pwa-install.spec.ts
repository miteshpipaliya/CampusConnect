import {test,expect,type Page} from '@playwright/test';
test.use({serviceWorkers:'block'});
async function signedIn(page:Page){
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/version')return route.continue();
  const data=path==='/api/auth'?{user:{uid:'pwa-test-student',profile:{handle:'pwastudent',avatarMediaId:null},rulesOnboarding:{required:false,step:5}}}:path==='/api/settings'?{settings:{theme:'dark'}}:path==='/api/notifications/summary'?{unread:0,unreadMessages:0}:path==='/api/chat'?{conversations:[]}:path==='/api/posts'?{posts:[],nextCursor:null}:path==='/api/stories/tray'?{groups:[]}:path==='/api/suggestions'?{members:[]}:path==='/api/referrals'?{status:'closed'}:{};
  return route.fulfill({status:path==='/api/chat/token'?403:200,json:data});
 });
}
test('public welcome page retains centered Enter Campus and has no install CTA',async({page})=>{
 await page.goto('/');
 for(const [width,height] of [[1440,900],[390,844],[768,1024]] as const){
  await page.setViewportSize({width,height});
  const enter=page.getByRole('link',{name:'ENTER CAMPUS'});await expect(enter).toBeVisible();
  await expect(page.getByRole('button',{name:'Install CampusConnect',exact:true})).toHaveCount(0);
  await expect(page.locator('.cc-campus-entry-actions')).toHaveCount(0);
  const b=await enter.boundingBox();expect(b&&Math.abs(b.x+b.width/2-width/2)<3).toBeTruthy();
 }
});
test('signed-in Settings native installation prompt is called only on click',async({page})=>{
 await signedIn(page);
 await page.addInitScript(()=>{Object.defineProperty(window,'ccPromptCalls',{value:0,writable:true});});
 await page.goto('/settings/install-app');
 const button=page.locator('.cc-page').getByRole('button',{name:'Install CampusConnect',exact:true});await expect(button).toBeVisible();
 await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.assign(event,{prompt:async()=>{const w=window as unknown as {ccPromptCalls:number};w.ccPromptCalls++},userChoice:Promise.resolve({outcome:'dismissed'})});window.dispatchEvent(event)});
 expect(await page.evaluate(()=>(window as unknown as {ccPromptCalls:number}).ccPromptCalls)).toBe(0);
 await button.click();expect(await page.evaluate(()=>(window as unknown as {ccPromptCalls:number}).ccPromptCalls)).toBe(1);
 await expect(page.locator('.cc-page').getByRole('dialog',{name:'Install CampusConnect'})).toBeVisible();
 await page.getByRole('button',{name:'Done',exact:true}).click();await expect(button).toBeVisible();
});
test('signed-in iPhone Settings offers manual installation',async({browser})=>{
 const context=await browser.newContext({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',viewport:{width:390,height:844},serviceWorkers:'block'});
 try{const page=await context.newPage();await signedIn(page);await page.goto('http://localhost:3000/settings/install-app');await page.locator('.cc-page').getByRole('button',{name:'Install CampusConnect',exact:true}).click();await expect(page.locator('.cc-page').getByRole('dialog')).toContainText('Add to Home Screen');await page.getByRole('button',{name:'Done',exact:true}).click();await expect(page.locator('.cc-page').getByRole('button',{name:'Install CampusConnect',exact:true})).toBeVisible()}finally{await context.close()}
});
test('installed standalone hides settings installation button',async({page})=>{
 await signedIn(page);
 await page.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=(query:string)=>query==='(display-mode: standalone)'?Object.assign(new EventTarget(),{matches:true,media:query,onchange:null,addListener:()=>{},removeListener:()=>{}}) as MediaQueryList:original(query)});
 await page.goto('/settings/install-app');await expect(page.getByRole('heading',{name:'Install CampusConnect'})).toBeVisible();await expect(page.locator('.cc-page').getByRole('button',{name:'Install CampusConnect',exact:true})).toHaveCount(0);
});
test('public deployment version is never cached',async({request})=>{
 const response=await request.get('/api/version');expect(response.ok()).toBeTruthy();expect(response.headers()['cache-control']).toContain('no-store');expect((await response.json()).version).toEqual(expect.any(String));
});
test('accepted native installation hides prompt only after appinstalled',async({page})=>{
 await signedIn(page);await page.goto('/settings/install-app');const button=page.locator('.cc-page').getByRole('button',{name:'Install CampusConnect',exact:true});await expect(button).toBeVisible();
 await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.assign(event,{prompt:async()=>{window.dispatchEvent(new Event('appinstalled'))},userChoice:Promise.resolve({outcome:'accepted'})});window.dispatchEvent(event)});
 await button.click();await expect(button).toHaveCount(0);await expect(page.getByRole('heading',{name:'Install CampusConnect'})).toBeVisible();
});
test('new deployment offers Later without forcing reload',async({page})=>{
 await page.route('**/api/version',route=>route.fulfill({json:{version:'different-deployed-version-for-test'}}));
 await page.goto('/');await expect(page.getByRole('button',{name:'Update now',exact:true})).toBeVisible({timeout:15000});
 await page.getByRole('button',{name:'Later',exact:true}).click();await expect(page.getByRole('button',{name:'Update now',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'ENTER CAMPUS'})).toBeVisible();
});

test('signed-in home displays install shortcut at desktop and mobile sizes',async({page})=>{
 await signedIn(page);await page.setViewportSize({width:1440,height:680});await page.goto('/home');
 const desktop=page.locator('.cc-sidebar').getByRole('button',{name:'Install CampusConnect'});await expect(desktop).toBeVisible();await desktop.scrollIntoViewIfNeeded();await desktop.click();await expect(page.locator('.cc-sidebar').getByRole('dialog',{name:'Install CampusConnect'})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click();
 for(const [width,height] of [[390,844],[768,1024]] as const){await page.setViewportSize({width,height});const mobile=page.locator('.cc-mobile-home-header').getByRole('button',{name:'Install CampusConnect'});await expect(mobile).toBeVisible();await mobile.click();await expect(page.locator('.cc-mobile-home-header').getByRole('dialog',{name:'Install CampusConnect'})).toBeVisible();await page.getByRole('button',{name:'Done',exact:true}).click()}
});
test('update confirmation is in-app and can be cancelled',async({page})=>{
 await page.route('**/api/version',route=>route.fulfill({json:{version:'different-deployed-version-for-test'}}));
 await page.goto('/');const notice=page.getByRole('complementary',{name:'CampusConnect update'});await expect(notice).toBeVisible({timeout:15000});await notice.getByRole('button',{name:'Update now'}).click();await expect(notice.getByRole('heading',{name:'Ready to update?'})).toBeVisible();await expect(notice.getByRole('button',{name:'Refresh & update'})).toBeVisible();await notice.getByRole('button',{name:'Cancel'}).click();await expect(notice.getByRole('heading',{name:'New update available'})).toBeVisible();await notice.getByRole('button',{name:'Later'}).click();await expect(notice).toHaveCount(0);
});

test('update popup and refresh confirmation are centered at phone, tablet and desktop sizes',async({page})=>{
 await page.route('**/api/version',route=>route.fulfill({json:{version:'different-deployed-version-for-center-test'}}));
 await page.goto('/');
 const notice=page.getByRole('complementary',{name:'CampusConnect update'});
 await expect(notice).toBeVisible({timeout:15000});
 const centered=async()=>{
  for(const [width,height] of [[390,844],[768,1024],[1440,900],[844,390]] as const){
   await page.setViewportSize({width,height});
   await expect.poll(async()=>{const b=await notice.boundingBox();return b?Math.max(Math.abs(b.x+b.width/2-width/2),Math.abs(b.y+b.height/2-height/2)):Infinity}).toBeLessThan(2);
   const b=await notice.boundingBox();expect(b&&b.x>=0&&b.y>=0&&b.x+b.width<=width&&b.y+b.height<=height).toBeTruthy();
  }
 };
 await centered();
 await notice.getByRole('button',{name:'Update now'}).click();
 await expect(notice.getByRole('heading',{name:'Ready to update?'})).toBeVisible();
 await centered();
 await notice.getByRole('button',{name:'Cancel'}).click();
 await notice.getByRole('button',{name:'Later'}).click();
 await expect(notice).toHaveCount(0);
});

test('confirmed page update refreshes only the requesting window even if the worker defers',async({page,request})=>{
 const current=(await (await request.get('/api/version')).json()).version;
 let outdated=true;
 await page.route('**/api/version',route=>route.fulfill({json:{version:outdated?'new-deployment-for-reload-test':current}}));
 await page.addInitScript(()=>{
  const serviceWorker=new EventTarget();
  const waiting={state:'installed',postMessage:(message:{type:string})=>{
   if(message.type!=='SKIP_WAITING')return;
   sessionStorage.setItem('cc-test-skip-count',String(Number(sessionStorage.getItem('cc-test-skip-count')||0)+1));
   serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'CC_UPDATE_DEFERRED'}}));
  }};
  const registration={waiting,update:async()=>{}};
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:Object.assign(serviceWorker,{controller:{},register:async()=>{sessionStorage.setItem('cc-test-registered','yes');return registration}})});
 });
 await page.goto('/');
 const notice=page.getByRole('complementary',{name:'CampusConnect update'});
 await expect(notice).toBeVisible({timeout:15000});
 await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('cc-test-registered'))).toBe('yes');
 await notice.getByRole('button',{name:'Update now'}).click();
 // No update while a media/editor dialog is open.
 await page.evaluate(()=>{const dialog=document.createElement('div');dialog.id='cc-test-editor';dialog.setAttribute('aria-modal','true');document.body.append(dialog)});
 await notice.getByRole('button',{name:'Refresh & update'}).click();
 await expect(notice.getByRole('status')).toContainText('Finish your media');
 expect(await page.evaluate(()=>sessionStorage.getItem('cc-test-skip-count'))).toBeNull();
 await page.evaluate(()=>document.getElementById('cc-test-editor')?.remove());
 outdated=false;
 const refreshed=page.waitForEvent('framenavigated',{predicate:frame=>frame===page.mainFrame()});
 await notice.getByRole('button',{name:'Refresh & update'}).click();
 await refreshed;
 await page.waitForLoadState('load');
 await expect(page.getByRole('link',{name:'ENTER CAMPUS'})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('cc-test-skip-count'))).toBe('1');
 // A still-waiting worker must not bring back the prompt on the current page.
 await expect(notice).toHaveCount(0);
 await page.evaluate(()=>navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
 await expect(notice).toHaveCount(0);
});
