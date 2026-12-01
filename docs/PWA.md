# CampusConnect PWA

After signing in, use Install App in the desktop sidebar or the download icon in the mobile/tablet Home header. More → Install CampusConnect and Settings → install app remain available. The public welcome page has no custom install button. Supported browsers receive their native prompt; all others receive device-specific manual instructions. Safari on iPhone/iPad uses Share → Add to Home Screen, macOS Safari supports Add to Dock, and Android/desktop Chromium use the browser install action. iOS Web Push requires iOS 16.4+ and installation; log in again if the installed app has a separate cookie jar.

## Cache and privacy
| Request | Strategy |
|---|---|
| /_next/static, /pwa-icon, /cc-mark.svg | cache-first public assets |
| /offline | precached public fallback |
| Navigation | network first; offline fallback; no HTML storage |
| APIs, RSC, range, private media, cross-origin | never intercepted or cached |

The root worker is generated from the deployed commit, with optional public Firebase configuration. Push: authenticated user opts in → FCM token → guarded /api/push → caller-owned Firestore subscription → generic data-only push → notification → messages or notifications. No student details in OS notifications. Test push is limited to three per hour. Foreground messages invalidate the existing notification summary. Push is optional; verify configuration and a real device before release.

Updates: /api/version returns the current public build identity without caching; foreground, reconnect and active 15-minute checks detect changes. Navigation is network-first. The service worker waits; a user can explicitly confirm Refresh & update in the styled in-app notification after saving work, or choose Later. There are no timer-driven reloads. If multiple app windows are open, the waiting worker defers activation. Ordinary reopen uses the latest deployed web code. Two generations of static caches are retained during transitions; private responses are never stored. Logout clears the app caches and badge. If a worker is stuck, DevTools Application → Service Workers → Unregister, clear CampusConnect Cache Storage, reload; on iOS remove and reinstall the home screen app if needed. Do not clear other origins.

## QA
CI covers manifest, icon bytes, service worker policy, public fallback and anonymous API response. Manual: test two builds on the same stable preview origin; Chrome installability; Android safe areas and navigation; iOS 16.4+ install/keyboard; closed-app push and click target; offline cache inspection; second-account isolation after logout; update prompt; desktop visual regression. All device checks require a real device and are not assumed passed.
