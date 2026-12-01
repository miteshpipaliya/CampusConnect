export type InstallPlatform='ios'|'android'|'mac-safari'|'desktop'|'embedded';
export function installPlatform(userAgent:string,platform:string,maxTouchPoints:number):InstallPlatform {
 if(/Instagram|FBAN|FBAV|FB_IAB|MicroMessenger|WhatsApp|Snapchat|TikTok|; wv\)|\bLine\//i.test(userAgent))return 'embedded';
 if(/iPad|iPhone|iPod/i.test(userAgent)||(platform==='MacIntel'&&maxTouchPoints>1))return 'ios';
 if(/Android/i.test(userAgent))return 'android';
 if(/Macintosh/i.test(userAgent)&&/Safari/i.test(userAgent)&&! /Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/i.test(userAgent))return 'mac-safari';
 return 'desktop';
}
export function installSteps(platform:InstallPlatform):string[] {
 switch(platform){
 case 'ios':return ['Open this page in Safari.','Tap Share (the square with an upward arrow). If needed, open the browser menu first.','Choose Add to Home Screen.','Enable Open as Web App if shown, then tap Add.'];
 case 'android':return ['Open this page in Chrome or another supported browser.','Tap the three-dot browser menu.','Choose Install app or Add to Home screen, then confirm.'];
 case 'mac-safari':return ['Open this page in Safari on macOS Sonoma or later.','Choose File → Add to Dock (or Share → Add to Dock).','Confirm Add, then open CampusConnect from the Dock.'];
 case 'embedded':return ['Copy the link below.','Open Safari on iPhone/iPad or Chrome on Android.','Paste the link and open CampusConnect.','Tap Install CampusConnect there and follow the device instructions.'];
 default:return ['Open this page in Chrome or Microsoft Edge.','Look for the install icon in the address bar or open the browser menu.','Choose Install CampusConnect / Apps → Install this site as an app, if offered, then confirm.'];
 }
}
