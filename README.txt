CLIXONTV INTEGRATED BUILD

Files:
- streaming/index.html, app.js, styles.css, firebase-config.js
- streaming/firestore.rules (starter rules for this app)

IMPORTANT SETUP
1. Replace the files in your hosting folder with the four files inside streaming/.
2. Firebase Console > Firestore Database > Rules: review and publish streaming/firestore.rules.
   The rules expect the admin account email zongo247customer.care@gmail.com and an existing
   document at admin/{AUTH_UID} or admins/{AUTH_UID}. Do not create a public admin write rule.
3. Confirm Firebase Authentication has Email/Password enabled and that the admin account exists.
4. Confirm Cloudinary cloud name diqrjgobk and unsigned upload preset starcode are correct.
   Restrict the unsigned preset in Cloudinary to the formats and folders you intend to accept.
5. Host over HTTPS (or localhost for testing). Do not open index.html as a file:// URL.
6. Large movie splitting uses FFmpeg.wasm from jsDelivr. Keep the page open and allow enough
   browser memory. A segment is checked against 100 MiB before upload; exceptionally large
   outputs stop with an error instead of silently publishing an oversized segment.

INTEGRATED FIXES
- Admin verification checks both admin/ and admins/ using UID or email record layouts.
- Comments/replies use one Firestore listener and local sorting/filtering, avoiding composite indexes.
- Video picker accepts browser-recognized video formats; large uploads are split in-browser.
- Each published part gets its own programmes document and is featured so it can appear on home.
- Sequential playback advances to the next part of the same movie group.

LIMITATIONS
This package cannot publish Firebase rules or verify your live Firebase/Cloudinary account from
this environment. Real uploads, auth, permissions, and live playback still need a browser test
against your deployed Firebase project. The rules are a starter tailored to the collections in
this build; preserve any other rules used by your project when merging them.
