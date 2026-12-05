# Clixontv — Website starter

Clixontv is a responsive, free-to-watch TV website starter with:
- Scheduled shared TV channel and on-demand library
- Persistent Clixontv player watermark
- Admin programme uploads using Cloudinary
- TV schedule / guide
- Manual video advertisements
- Ten station-break message slots (up to 10 custom break cards)
- Email/password accounts
- Programme comments, replies and like reactions
- Total programme view counter
- Concurrent viewer presence with 30-second heartbeat and 90-second expiry
- Featured shows, categories, search, responsive layouts and admin management

## 1. Configure Firebase
The supplied Firebase web config is in `firebase-config.js` for project `neostore-81b57`.

In Firebase Console:
1. Enable Authentication → Email/Password.
2. Create a Cloud Firestore database.
3. Publish the included `firestore.rules`.
4. Add a composite index if Firestore asks for one when comments are queried.
5. In Authentication, create your own user account.

### Secure admin access
Admin access is based on a Firebase Authentication custom claim named `admin`. Do not make an admin flag editable by the browser.

Using a trusted local environment with Firebase Admin SDK, run a one-time script such as:

```js
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

initializeApp({ credential: applicationDefault() });
await getAuth().setCustomUserClaims("YOUR_FIREBASE_USER_UID", { admin: true });
console.log("Admin claim set. Sign out and sign back in.");
```

Never put a service-account JSON file in this website folder or upload it to hosting.

## 2. Configure Cloudinary
`firebase-config.js` currently uses the Cloudinary cloud name and unsigned upload preset previously supplied:
- Cloud name: `diqrjgobk`
- Upload preset: `starcode`

In Cloudinary Console, confirm that `starcode` is an **unsigned** upload preset. Restrict allowed formats, upload size, folders and transformations in Cloudinary settings. The client uploader limits video uploads to 500 MB and image uploads to 12 MB; the preset's server-side limits should also be configured.

Videos are stored and delivered by Cloudinary. Use MP4/H.264 sources for broad browser compatibility. For large audiences and adaptive bitrate streaming, configure Cloudinary HLS/DASH delivery or a dedicated video streaming service and use its manifest URL.

## 3. Run locally
Because the app uses ES modules, run it from a local web server (not by opening `index.html` as a file).

Example:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080`.

You can also deploy the folder to Firebase Hosting or another static host.

## 4. Important broadcasting behaviour
- Scheduled programmes are selected from the shared Firestore schedule and the browser's clock.
- A schedule entry starts at its configured time; viewers joining late start at the current programme's beginning in this starter version.
- The player watermark remains visible over programme playback and ads.
- The 20-minute break timer is client-side. Ads rotate from active manual ad records; if none are active, a 12-second branded break is shown and playback resumes.
- Ad duration is respected as a maximum display length; the ad's own `ended` event can finish it sooner.
- The `transitionSeconds` value is stored with each schedule item; full playlist playout automation and seamless frame-accurate handoff require a trusted server-side scheduler and a streaming origin. This starter is the website/admin foundation, not a broadcast playout server.

## 5. Important production hardening
This is a functional starter, not a finished broadcast-grade service. Before a public launch:
- Add Cloud Functions / Cloud Run server logic to maintain the authoritative broadcast clock, enforce ad breaks, clean expired presence documents and validate view sessions.
- Add a server-side view-event function to prevent clients from inflating total views.
- Replace the simple increment-based comment likes with per-user reaction documents to prevent repeat likes.
- Add rate limiting, abuse reporting, moderation, email verification and account recovery.
- Configure Firestore indexes and test security rules in the Firebase Emulator.
- Consider Firestore cost: real-time listeners, comments and presence reads grow with audience.
- Configure Cloudinary video transformations, HLS manifests and CDN delivery.
- Add consent/privacy information and ensure you have distribution rights for every programme and advertisement you upload.

## 6. Project files
- `index.html` — page structure
- `styles.css` — responsive visual design
- `app.js` — Firebase app, player, schedules, comments, presence and admin UI
- `firebase-config.js` — Firebase and Cloudinary public configuration
- `firestore.rules` — starter security rules
