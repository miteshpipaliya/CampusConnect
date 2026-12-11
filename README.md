# CampusConnect

CampusConnect is a general-purpose, Instagram-inspired social networking PWA. This sale-audit branch retains Next.js 15/React 19/TypeScript and Node.js 24, Firebase Authentication/Firestore, private Cloudflare R2, Stream Chat, Resend OTP and optional FCM. Posts, stories, Reels, profiles, search, messages, notifications and moderation remain the intended supported features; see manual QA and limitations for actual verification. The product landing page now accepts ordinary email addresses without an audio gate; registration requires verified OTP, profile, consent and password. New accounts require explicit OPEN_REGISTRATION_ENABLED=true after isolated-data and legal review. Existing verified accounts remain eligible.

## Setup and handover
- [Clean setup](docs/SETUP_GUIDE.md)
- [Provider configuration](docs/INTEGRATIONS_SETUP.md)
- [Buyer handover](docs/BUYER_HANDOVER.md)
- [Known limitations](docs/KNOWN_LIMITATIONS.md)
- [Architecture](ARCHITECTURE.md)
- [Real-device QA](docs/MANUAL_QA.md)
- [PWA](docs/PWA.md)

Run npm ci, npm run lint, npm run typecheck, npm test, npm run audit, npm run build and npm run test:e2e. Use Node.js 24. Copy .env.example into a gitignored .env.local and configure your own services. Keep preview and production isolated; never include credentials or private student data in a demo. The existing production branch/domain are not modified by sale-audit. No third-party account ownership is automatically transferred.
