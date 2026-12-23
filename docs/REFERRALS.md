# CampusConnect · BVM registration and BugBoy referrals

The entrance, account chooser and synchronized recordings follow `desktopui` at `20e0c61`. The original welcome and button text refer to BVM. The registration form accepts both BVM and personal addresses. Direct links to login, registration and recovery work independently of audio.

## Identity and configuration

- Both use `/api/auth`, Resend, Firebase Authentication, the existing `users` and `handles` documents and the same five-day HTTP-only session. The deployment must already have `OPEN_REGISTRATION_ENABLED=true` for new signups. Login and recovery remain separate from the registration switch.
- Keep the existing server values for `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` and `OTP_SIGNING_SECRET` (32+ characters). No new required variables. Keep the original stable `REFERRAL_SIGNING_SECRET` if used previously, otherwise keep using the existing OTP key as the fallback. Changing the ledger key requires a migration. Optional `APPROVED_TEST_EMAILS` excludes test addresses from referral credit only.
- Owner controls still require configured `ADMIN_OWNER_UID`, `ADMIN_OWNER_EMAIL`, the Firebase admin claim, a verified active account and a non-revoked session. Account creation assigns no claims.
- A recognized student mailbox has two admission-year digits, a historical department code (cp, el, ec, it, me, cl, ee or pr), 3–8 ID digits and the exact domain bvmengineering.ac.in. The provisional year range is 2020 through next year. All other valid addresses can use email verification. Department and entry year are shown on the user's own profile. A mailbox label never confirms current enrolment.
- OTP codes expire in ten minutes, with five tries per code, one send per minute and five sends per address per hour plus the existing IP limits. A successful code produces a one-use, ten-minute HTTP-only proof. Password reset and registration carry different purposes. The server identifies account state only after verifying the code.

## Stored records and rules

The Firestore client deny-all rules and checked-in indexes are unchanged. Check that the existing indexes for `referrals` and `scores` are enabled in the intended project. No production migration, reset, competition creation or backfill runs at deployment.

1. A valid `/r/CC-XXXX` or legacy long code resolves to an active owner. A signed first-touch HTTP-only cookie lasts up to 30 days. Visits use randomized signatures. Old signed links remain readable. A new `referralCodes/{code}/visits/{tokenDigest}` subcollection records `openedAt` and `expiresAt`. Reopening a link with an active first invitation preserves that invitation.
2. The OTP challenge stores its purpose and a validated visit reference. The same visit receives `registrationStartedAt` and `emailVerifiedAt`. Successful verification precedes account creation. The profile transaction records `accountCreatedAt`. Visits contain no raw email, OTP or cookie. The expiry field does not by itself enable automatic Firestore TTL deletion.
3. A new Firebase identity and profile with a previously unseen keyed `referralStudents` entry can be referred. The profile stores `emailVerifiedAt`, the historical department fields, `verifiedInstitutionalEmail`, the referral window and any captured link. Existing profiles and orphaned Auth identities cannot receive retroactive credit. Known Gmail and Outlook aliases share a ledger entry. There is no cross-provider identity or roster check.
4. The existing `referralCodes` reservation is unique, retries collisions and preserves legacy aliases. Verified active users can share from Profile → Referral link. New members can also enter a code under More → Leaderboard during the first 24 hours. A valid link takes priority. For interrupted processing, reopening the leaderboard retries pending attribution.
5. The server checks both active Firebase identities and profiles, disallows self-referrals and atomically creates `referrals/{referredUid}`, updates `referralStats` and records `attributedAt` on a link visit. One eligible lifetime credit per new user, regardless of provider. Only pairs with two BVM student mailboxes qualify for competition points during the active window. No points for link opens, OTP requests or incomplete accounts.
6. Existing `referralConfig/current`, `referralCompetitions/{id}/scores` and `referralAuditLogs` are reused. Owner controls on the leaderboard can schedule up to 30 days, review, reconcile and finalize. Finalization rejects unresolved flags or more than 400 scores or 5,000 relationships. The prize catalog does not start a new contest or issue prizes.

## Manual checks on an isolated deployment

1. Use a dedicated Firebase test project, a configured Resend sender, an authorized inbox and an isolated media bucket. Do not attach a preview to live student records. Set the existing registration switch for this test environment.
2. Open `/register` on a phone and enter a BVM student address you control. Send the code, check that immediate resend is disabled, enter the six digits, choose a unique handle, accept the terms and privacy notice, then set and confirm a 12+ character password. Check the success screen and `/home`.
3. Open `/profile/me`, verify the student email label and department, choose Referral link and copy it. In a separate browser open the invitation, register with a personal inbox and repeat the OTP flow. The personal profile should show only Email verified. The inviter should see one new lifetime credit. Check duplicate submission and self-referral rejection.
4. Repeat with another eligible BVM mailbox during a test competition. Check that both lifetime and competition counts increase exactly once. Sign out, sign back in and verify password recovery. Check restricted admin APIs from both ordinary accounts and the configured owner.
5. In More → Communities choose a topic, create a tagged post or Reel and verify its visibility. Follow the creator, publish a Story, check pause and resume, and test comments, saves, notifications and messaging. Test the audio player and transcript on the leaderboard.

## Automated checks

Use Node 24. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit`, `npm run build`, `npx playwright install chromium` and `npm run test:e2e`. Browser tests use controlled API fixtures for authenticated flows.

For the additional route integration suite, use a fresh local Auth and Firestore emulator pair with Java and the Firebase CLI installed. Run from the repository root after the production build.

```sh
firebase emulators:exec --project demo-campusconnect --config tests/integration/firebase.json --only auth,firestore 'node --test tests/integration/campus.mjs'
```

The test uses loopback ports 9199, 8188 and 3187. It sends requests to the built Next application and both emulators. Resend messages stay in memory. Media reservation and URL signing use fixture keys with simulated upload completion. Real inbox receipt, R2 transfers, real Stream sessions, production indexes and device-specific behavior still need provider checks.

## Motivate entrance and student details

Open `/` and select Enter Campus. The original 34.27-second recording starts with that click. Captions and highlighting follow the audio clock. Select Speaking to pause and Resume audio to continue. After the last word, the account chooser appears. If the file fails to load, retry or continue to account options. A signed cookie remembers completion for 30 days where signing is configured. A signed-in account can continue to the feed.

On Home, choose Play / resume audio to hear the five community and referral recordings. Choose Listen later to defer them for this tab. Completed steps are saved in `users.rulesOnboarding`. An interruption restarts the current recording on the next visit. The server checks the sequence, attempt and elapsed time. Deferral does not record completion or award referral credit. The historic prize sequence is part of the recording. Check the leaderboard for current competition eligibility.

During registration, enter your name and username, then select Continue to review Branch and Relationship status. The original B.Tech and M.Tech programmes are available. A recognized student address constrains the department and admission year. Personal accounts may leave these details blank or enter a programme manually. Updates in Edit profile do not grant student verification or owner access. The existing enrollment number is private. New BVM registrations derive it from the verified mailbox.

The optional `users.admissionYear` and `users.academicVisibility` fields supplement the existing degree, branch, division, search keys, relationship status and relationship visibility. No migration is required. New accounts default to Only me for both audiences. Campus and Followers are separate opt-ins for each set of fields. Private profiles still require an accepted follow. Check your own profile, then compare a second account before and after following.

## Live updates

The authenticated `/api/live` event stream sends only refresh topics. On Home it watches the newest post and Story, on Reels it checks for new Reels, and on your profile or leaderboard it watches your own profile or referral statistics. The normal access-controlled API supplies the data. The stream closes on backgrounding or navigation and reconnects after 50 seconds to recheck authentication. Running streams consume function time and Firestore reads. Monitor usage before broad rollout. Existing Stream Chat and notification behavior stay separate.

To test, open two isolated browser sessions. Follow the author, keep Home open and have the author post a Story. Check the tray without reloading. Try a Reel with the viewer at the top of Reels, then while scrolled down. Check that an active referral page updates after a successful invitation. In another tab of the same browser, sign out and verify that protected content disappears.
