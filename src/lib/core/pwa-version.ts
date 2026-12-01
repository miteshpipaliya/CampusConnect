/** Public build identity only. Never expose environment configuration. */
export function pwaVersion(){return process.env.VERCEL_GIT_COMMIT_SHA||process.env.VERCEL_DEPLOYMENT_ID||'local'}
