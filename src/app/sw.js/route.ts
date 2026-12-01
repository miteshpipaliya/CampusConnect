import {buildServiceWorker} from '@/lib/core/sw-script';
import {pushConfig} from '@/lib/server/push-config';
import {pwaVersion} from '@/lib/core/pwa-version';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function GET(){
 const cfg=pushConfig();
 return new Response(buildServiceWorker({version:pwaVersion(),push:cfg?{firebase:cfg.firebase}:null}),{headers:{'Content-Type':'application/javascript; charset=utf-8','Cache-Control':'no-cache, no-store, must-revalidate','Service-Worker-Allowed':'/','X-Content-Type-Options':'nosniff'}});
}
