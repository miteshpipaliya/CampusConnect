# CampusConnect buyer handover

This branch generalizes the existing social product. It does not migrate hosting or databases. New account creation requires explicit OPEN_REGISTRATION_ENABLED=true, after the operator has verified isolated demo data and reviewed legal notices. Existing verified accounts can sign in independently of that flag. Do not connect an open-registration preview to the old campus database: its legacy campus visibility was designed for a restricted audience. Use separate credentials/resources and fictional media for the demo. Do not migrate private student records into the sold package without a lawful, separately approved process.

1. Agree in writing on the code, domain, owned assets, support scope, exclusions and payment. Use escrow or an agreed secure transfer process. Do not promise operating traction or capacity without evidence.
2. Deliver a sanitized repository or clean source export after payment is secured. Scan current source and any Git history before granting access; never expose secrets. Transfer only the repo, not a personal GitHub account. The branch does not rewrite history.
3. Buyer creates their own hosting, Firebase Auth/Firestore, private R2, Stream Chat and Resend projects. Follow SETUP_GUIDE.md and INTEGRATIONS_SETUP.md. Use a new .env.local or deployment environment, not the seller's credentials. Keep production and preview separate.
4. Verify a fresh deploy, real OTP and password reset, two-account social and media operations, chat permissions, PWA and moderation. Compare with docs/MANUAL_QA.md. Keep any unverified feature listed as such.
5. Transfer the domain if agreed, after buyer deployment acceptance. Ensure DNS, TLS, email sender DNS, CORS and push configuration are consistent. Avoid downtime; retain rollback capability.
6. After agreed acceptance and payment release, revoke only seller project-specific keys at each provider and remove old hosting credentials. Do not delete accounts/data or outstanding historical reward records automatically. Rotate any credentials that were ever exposed; GitHub secret scanning is not proof that all historical assets are transferable.

No personal provider account, student database, private messages or unlicensed assets are included by default. Use an independent legal review and complete data/retention notices before opening public registration.
