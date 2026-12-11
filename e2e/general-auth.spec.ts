import {test,expect,type Page} from '@playwright/test';
test.use({serviceWorkers:'block'});
type Action={action:string;email?:string;code?:string;password?:string;profile?:{name:string;handle:string;acceptTerms:boolean;acknowledgePrivacy:boolean}};
async function fixture(page:Page,existing=false){
 const actions:Action[]=[];let signedIn=false;
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/version')return route.continue();
  if(path==='/api/auth'&&route.request().method()==='POST'){
   const action=route.request().postDataJSON() as Action;actions.push(action);
   if(action.action==='requestOtp')return route.fulfill({json:{ok:true,message:'A six-digit verification code was sent.'}});
   if(action.action==='verifyOtp')return route.fulfill(action.code==='123456'?{json:{ok:true,needsProfile:!existing,email:action.email}}:{status:400,json:{error:'Incorrect code. Please try again'}});
   if(action.action==='loginPassword'&&action.password!=='example-password-123')return route.fulfill({status:401,json:{error:'Invalid email or password'}});
   if(action.action==='finishOtp'&&action.profile?.handle==='taken.name')return route.fulfill({status:409,json:{error:'Username already taken. Choose another'}});
   if(action.action==='finishOtp'||action.action==='loginPassword'){signedIn=true;return route.fulfill({json:{ok:true}})}
  }
  if(path==='/api/auth')return route.fulfill(signedIn?{json:{user:{uid:'fake-test-account',profile:{handle:'demo.person',avatarMediaId:null}}}}:{status:401,json:{error:'Sign in required'}});
  const data=path==='/api/notifications/summary'?{unread:0,unreadMessages:0}:path==='/api/posts'?{posts:[],nextCursor:null}:path==='/api/stories/tray'?{groups:[]}:path==='/api/suggestions'?{members:[]}:path==='/api/chat'?{conversations:[]}:path==='/api/settings'?{settings:{theme:'dark'}}:{};
  return route.fulfill({status:path==='/api/chat/token'?403:200,json:data});
 });return actions;
}
test('general email registration completes OTP, profile, consent and password without audio (mocked backend)',async({page})=>{
 const actions=await fixture(page);await page.goto('/register');await page.getByLabel('Email address').fill('example.user@gmail.com');await page.getByRole('button',{name:'Send verification code'}).click();await page.getByLabel('Verification code digit 1',{exact:true}).fill('111111');await page.getByRole('button',{name:'Verify code'}).click();await expect(page.locator('.sale-form').getByRole('alert')).toContainText('Incorrect code');await page.getByLabel('Verification code digit 1',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify code'}).click();await page.getByLabel('Full name').fill('Demo Person');await page.getByLabel('Username').fill('demo.person');await page.getByRole('checkbox').nth(0).check();await page.getByRole('checkbox').nth(1).check();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.locator('input[name=password]').fill('example-password-123');await page.getByLabel('Confirm password').fill('example-password-123');await page.getByRole('button',{name:'Save password & enter CampusConnect'}).click();await expect(page).toHaveURL(/\/home$/);await expect(page.locator('.cc-app')).toBeVisible();expect(actions.map(a=>a.action)).toEqual(['requestOtp','verifyOtp','verifyOtp','finishOtp']);expect(actions.at(-1)?.profile).toEqual({name:'Demo Person',handle:'demo.person',acceptTerms:true,acknowledgePrivacy:true});await expect(page.locator('.cc-rules-dialog')).toHaveCount(0);await expect(page.getByRole('link',{name:'Leaderboard',exact:true})).toHaveCount(0);
});
test('existing user login rejects wrong password and then opens home (mocked backend)',async({page})=>{
 const actions=await fixture(page,true);await page.goto('/login');await page.getByLabel('Email address').fill('person@outlook.com');await page.locator('input[name=password]').fill('incorrect-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.sale-form').getByRole('alert')).toContainText('Invalid email or password');await page.locator('input[name=password]').fill('example-password-123');await page.getByRole('button',{name:'Show password'}).click();await expect(page.locator('input[name=password]')).toHaveAttribute('type','text');await page.getByRole('button',{name:'Hide password'}).click();await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/home$/);expect(actions.map(a=>a.action)).toEqual(['loginPassword','loginPassword']);
});
test('existing account password reset uses verified OTP (mocked backend)',async({page})=>{
 const actions=await fixture(page,true);await page.goto('/forgot-password');await page.getByLabel('Email address').fill('person@example.com');await page.getByRole('button',{name:'Send verification code'}).click();await page.getByLabel('Verification code digit 1',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify code'}).click();await page.locator('input[name=password]').fill('example-password-123');await page.getByLabel('Confirm password').fill('example-password-123');await page.getByRole('button',{name:'Save password & enter CampusConnect'}).click();await expect(page).toHaveURL(/\/home$/);expect(actions.map(a=>a.action)).toEqual(['requestOtp','verifyOtp','finishOtp']);expect(actions.at(-1)?.profile).toBeUndefined();
});
test('retired features are absent and public preview does not request real content',async({page,request},testInfo)=>{
 const forbidden:string[]=[];page.on('request',req=>{const p=new URL(req.url()).pathname;if(/^\/api\/(posts|stories|reels|referrals|leaderboard|introduction|rules-onboarding)(\/|$)/.test(p))forbidden.push(p)});await page.goto('/');for(const [width,height] of [[1440,900],[768,1024],[390,844]] as const){await page.setViewportSize({width,height});await expect(page.getByRole('heading',{level:1,name:/Your Social Life/})).toBeVisible();await expect(page.getByText('Illustrative product preview',{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Create account'}).first()).toHaveAttribute('href','/?auth=register');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:testInfo.outputPath('landing-'+width+'.png'),fullPage:true})}expect(forbidden).toEqual([]);for(const path of ['/leaderboard','/api/referrals','/api/leaderboard','/api/introduction','/api/rules-onboarding','/audio/introduction.mp3'])expect((await request.get(path)).status(),path).toBe(404);
});

test('duplicate username allows verified registration to recover (mocked backend)',async({page})=>{const actions=await fixture(page);await page.goto('/register');await page.getByLabel('Email address').fill('example.user@gmail.com');await page.getByRole('button',{name:'Send verification code'}).click();await page.getByLabel('Verification code digit 1',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify code'}).click();await page.getByLabel('Full name').fill('Demo Person');await page.getByLabel('Username').fill('taken.name');await page.getByRole('checkbox').nth(0).check();await page.getByRole('checkbox').nth(1).check();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.locator('input[name=password]').fill('example-password-123');await page.getByLabel('Confirm password').fill('different-password-123');await page.getByRole('button',{name:'Save password & enter CampusConnect'}).click();await expect(page.locator('.sale-form').getByRole('alert')).toContainText('Passwords do not match');expect(actions.map(a=>a.action)).toEqual(['requestOtp','verifyOtp']);await page.getByLabel('Confirm password').fill('example-password-123');await page.getByRole('button',{name:'Save password & enter CampusConnect'}).click();await expect(page.locator('.sale-form').getByRole('alert')).toContainText('Username already taken');await page.getByRole('button',{name:'Back to profile'}).click();await page.getByLabel('Username').fill('demo.person');await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Save password & enter CampusConnect'}).click();await expect(page).toHaveURL(/\/home$/);expect(actions.map(a=>a.action)).toEqual(['requestOtp','verifyOtp','finishOtp','finishOtp']);expect(actions.at(-1)?.profile?.handle).toBe('demo.person');});

test('homepage authentication panels switch, close and support history',async({page})=>{await page.goto('/');const heading=page.getByRole('heading',{name:/Your Social Life/});await expect(heading).toBeVisible();await page.getByRole('link',{name:'Create account',exact:true}).first().click();await expect(page).toHaveURL(/auth=register/);await expect(heading).toBeVisible();await expect(page.getByLabel('Email address')).toBeVisible();await expect(page.getByText('Illustrative product preview',{exact:true})).toHaveCount(0);await page.locator('.sale-switch').getByRole('link',{name:'Sign in'}).click();await expect(page).toHaveURL(/auth=login/);await expect(page.locator('input[name=password]')).toBeVisible();await page.getByRole('link',{name:'Forgot password?'}).click();await expect(page).toHaveURL(/auth=reset/);await page.goBack();await expect(page.locator('input[name=password]')).toBeVisible();await page.getByRole('button',{name:'Close authentication'}).click();await expect(page.getByText('Illustrative product preview',{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Terms of Service',exact:true})).toHaveAttribute('href','/terms');await expect(page.getByRole('link',{name:'Privacy Policy',exact:true})).toHaveAttribute('href','/privacy');});

test('floating feature cards adapt to viewport and authentication state',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');
 const cards=page.locator('[data-feature][data-position]');
 await expect(cards).toHaveCount(7);
 for(const width of [1920,1440,1280,1101,1024,768,700,390,320]){
  await page.setViewportSize({width,height:900});
  for(let i=0;i<7;i++)await expect(cards.nth(i)).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  expect(await cards.evaluateAll(els=>els.every(el=>getComputedStyle(el).animationName==='none'))).toBeTruthy();
 }
 await page.setViewportSize({width:1440,height:900});
 await page.emulateMedia({reducedMotion:'no-preference'});
 expect(await cards.evaluateAll(els=>els.map(el=>getComputedStyle(el).animationDuration))).toEqual(['5.8s','6.5s','5.2s','7s','6.2s','7.5s','5.6s']);
 await page.getByRole('link',{name:'Create account',exact:true}).first().click();
 await expect(cards).toHaveCount(0);
 await page.getByRole('button',{name:'Close authentication'}).click();
 await expect(cards).toHaveCount(7);
});

test('public feature navigation is compact and links to all core feature details',async({page})=>{
 await page.goto('/');
 const quick=page.getByRole('region',{name:'Social features'});
 await expect(quick.getByRole('link')).toHaveCount(7);
 await expect(page.getByText('Everything for your social life.',{exact:true})).toHaveCount(0);
 await quick.getByRole('link',{name:'Posts',exact:true}).click();
 await expect(page).toHaveURL(/\/features#posts$/);
 await expect(page.getByRole('heading',{name:'Posts',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{level:3})).toHaveCount(10);
 for(const width of [1440,768,390,320]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
 }
 await page.getByRole('link',{name:'Get started',exact:true}).click();
 await expect(page).toHaveURL(/auth=register/);
 await expect(page.getByLabel('Email address')).toBeVisible();
});
