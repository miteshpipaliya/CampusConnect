# Replay onboarding without deleting student content

Sign in to the existing account, open Settings → log out, choose Replay onboarding, and confirm. This resets only the signed-in student's introduction and rules progress, revokes this device's session, expires the introduction and OTP cookies, clears the local application cache, and returns to the welcome page. Existing UID, profile details, posts, reels, messages and referral records stay intact. Other devices are not signed out by this operation.

Click Enter Campus, listen to the welcome recording, then use "Set or reset password using email verification" on the login page. Use the full institutional email address and fresh OTP; choose a password as required by the existing verified account recovery flow. The existing account is reused. The five rules/referral recordings start from step zero. Browser autoplay restrictions may require tapping Play / resume audio.

No email is embedded in code and there is no public or administrator-targeted reset endpoint. The authenticated owner must initiate replay. If already signed out, sign in first.

Automated browser coverage mocks the API; production OTP delivery and physical-device playback require manual verification. Never delete the Firebase Auth user or Firestore profile merely to replay onboarding.
