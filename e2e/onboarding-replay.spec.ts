import {test,expect} from '@playwright/test';
test.use({serviceWorkers:'block'});
test('authenticated student can confirm onboarding replay without deleting their account',async({page})=>{
 let replayed=false;const actions:string[]=[];
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/api/auth'&&route.request().method()==='POST'){
   actions.push(route.request().postDataJSON().action);
   replayed=true;
   return route.fulfill({json:{ok:true}});
  }
  if(path==='/api/auth')return route.fulfill(replayed?{status:401,json:{error:'Sign in required'}}:{json:{user:{uid:'replay-fixture',profile:{handle:'campusstudent',avatarMediaId:null},rulesOnboarding:{required:false,step:5}}}});
  if(path==='/api/introduction')return route.fulfill({json:{completed:false}});
  if(path==='/api/chat/token')return route.fulfill({status:403,json:{error:'Disabled for fixture'}});
  return route.fulfill({json:path==='/api/notifications/summary'?{unread:0,unreadMessages:0}:path==='/api/posts'?{posts:[],nextCursor:null}:path==='/api/stories/tray'?{groups:[]}:path==='/api/suggestions'?{members:[]}:path==='/api/chat'?{conversations:[]}:path==='/api/referrals'?{status:'closed'}:{}});
 });
 await page.goto('/settings/log-out');
 await page.getByRole('button',{name:'Replay onboarding',exact:true}).click();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 expect(actions).toEqual([]);
 await page.getByRole('button',{name:'Replay onboarding',exact:true}).click();
 await page.getByRole('button',{name:'Confirm replay and sign out'}).click();
 await expect(page).toHaveURL(/\/$/);
 await expect(page.getByRole('link',{name:'ENTER CAMPUS'})).toBeVisible();
 expect(actions).toEqual(['replayOnboarding']);
});
