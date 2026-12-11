# Sale-ready branch limits and release gates

- Scope: current social web app and PWA. Dedicated community pages are placeholders; no completed Reddit-style community system, native app or verified high-load capacity is claimed.
- Existing production data and service credentials are untouched. Audio onboarding, leaderboard, referral rewards and institutional eligibility have been retired from this branch; historical obligations and database records are not deleted.
- Public registration expands the audience of legacy campus-visible content. Use a clean demo/buyer database; require explicit authorization and privacy review before enabling registration on old data. OPEN_REGISTRATION_ENABLED defaults closed for new accounts. Existing verified users retain access.
- Automated tests use local/mocked integration fixtures where applicable. Actual Firebase, Resend, R2, Stream, FCM and physical devices need owner-controlled staging acceptance. Do not report mocked OTP as delivered email.
- Existing architecture has bounded queries and optional Stream tokens; no enterprise concurrency promise. See current performance and manual QA documents. Historical root reports are not current release evidence.
- Privacy and terms are drafts requiring operator/legal review and valid contact information. Verify ownership of code, logo and sample content before selling. No production merge or DNS change is included.
