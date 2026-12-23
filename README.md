# CampusConnect

CampusConnect is a student social network that started at BVM. Students can use a BVM or personal email, verify an OTP, and share posts, Stories and Reels. The restored campus entrance includes BugBoy’s original recordings. The referral dashboard, campus topics and leaderboard use the existing authenticated application.

See [BVM registration and referral setup](docs/REFERRALS.md) for the sign-up switch, competition rules, Firestore fields, emulator tests and manual verification steps.

## Setup and handover
- [Clean setup](docs/SETUP_GUIDE.md)
- [Provider configuration](docs/INTEGRATIONS_SETUP.md)
- [Buyer handover](docs/BUYER_HANDOVER.md)
- [Known limitations](docs/KNOWN_LIMITATIONS.md)
- [Architecture](ARCHITECTURE.md)
- [Real-device QA](docs/MANUAL_QA.md)
- [PWA](docs/PWA.md)

Run npm ci, npm run lint, npm run typecheck, npm test, npm run audit, npm run build and npm run test:e2e. Use Node.js 24. Copy .env.example into a gitignored .env.local and configure your own services. Keep preview and production isolated; never include credentials or private student data in a demo. No third-party account ownership is automatically transferred.
