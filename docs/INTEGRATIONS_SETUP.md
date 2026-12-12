# Integration setup (buyer-owned projects)

Firebase: create a new project, enable Email/Password sign-in and Firestore, generate a restricted server service-account credential, set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY and NEXT_PUBLIC_FIREBASE_API_KEY. Authorize intended domains where required; deploy default-deny rules and declared indexes. Never grant broad direct client access.

## Single-owner admin activation

The admin panel is fail-closed. It requires all of the following: ADMIN_OWNER_UID and ADMIN_OWNER_EMAIL set in the server environment; the Firebase Auth user's UID and email match those values; the email is verified; the Auth account is enabled; the user has the Firebase custom claim admin=true; the users/{uid} Firestore profile exists and is not suspended; and the request has a valid signed-in session.

1. In Firebase Console → Authentication → Users, create/use the one owner account, verify its email, and copy its exact UID.
2. In Vercel → Project → Settings → Environment Variables, add ADMIN_OWNER_UID and ADMIN_OWNER_EMAIL for the Production environment (and Preview only if you intentionally want a separate preview owner). Do not prefix either with NEXT_PUBLIC_.
3. Locally create a gitignored .env.local containing the existing Firebase Admin service-account values and the two owner values. Never paste service-account credentials into source code, GitHub, a browser/client component, or a chat.
4. From the repository root, run the dry-run first: node --env-file=.env.local scripts/set-admin.mjs --dry-run
5. If the project ID and verified owner identity are correct, explicitly apply the claim: node --env-file=.env.local scripts/set-admin.mjs --apply
6. Redeploy the Production deployment after setting Vercel variables. Sign out of CampusConnect, sign back in, and open /admin.

The command defaults to no action unless --apply is explicitly supplied. It preserves existing custom claims while setting admin=true. Do not run it against a project you do not own or administer.

R2: create a private bucket; set R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ENDPOINT, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. Restrict keys to the intended bucket. Set CORS to exact preview/production origins with the necessary PUT/GET/HEAD methods and content-type headers; verify signed upload, confirm, expiration and private media access. Do not make the bucket public. Optional S3-compatible settings are documented in .env.example; use only one configured storage provider.

Stream Chat: create a new app, set STREAM_API_KEY and STREAM_API_SECRET server-side, confirm channel membership permissions and two-way blocking; keep STREAM_CLIENT_TOKENS_ENABLED=false until real two-user tests pass. Test REST fallback and live client tokens separately.

Resend: verify a buyer-controlled sender domain and DNS, set RESEND_API_KEY and RESEND_FROM_EMAIL. Confirm actual six-digit code delivery, expiry, retry limits and password reset. Use an independently generated OTP_SIGNING_SECRET (minimum 32 characters); never reuse old project secrets. CRON_SECRET protects cleanup; leave destructive cleanup flags disabled until retention policy and dry run are approved.

FCM: if enabled, populate FIREBASE_WEB_PUSH_VAPID_KEY, NEXT_PUBLIC_FIREBASE_PROJECT_ID, NEXT_PUBLIC_FIREBASE_APP_ID, NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID and FCM_PUSH_ENABLED in accordance with project settings. Test opt-in, generic notification content, logout and iOS installed PWA permissions. Leave disabled when not configured.

Hosting: connect the buyer's GitHub repository to a commercial-compatible Node host, use separate environment variables per environment, set Node 24 and run the documented build. Configure domain and HTTPS. No migration to Workers is included. Review ongoing service pricing/quotas independently and avoid assuming unlimited free use.
