import {pwaVersion} from '@/lib/core/pwa-version';
export const dynamic='force-dynamic';
export function GET(){return Response.json({version:pwaVersion()},{headers:{'Cache-Control':'no-store, max-age=0, must-revalidate','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}
