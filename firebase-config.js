// Public Firebase web-app configuration. Security must be enforced by Firestore Rules.
export const firebaseConfig = {
  apiKey: "AIzaSyAC3qCkDfdS2X8YA6deg01lXif7qAStfQQ",
  authDomain: "neostore-81b57.firebaseapp.com",
  projectId: "neostore-81b57",
  storageBucket: "neostore-81b57.firebasestorage.app",
  messagingSenderId: "760637387702",
  appId: "1:760637387702:web:3c7c231c34a3513d1a4717"
};

export const cloudinaryConfig = {
  cloudName: "diqrjgobk",
  uploadPreset: "starcode" // unsigned upload preset; restrict allowed formats and size in Cloudinary
};

// Admin access is controlled by Firebase Authentication custom claims.
// Do not add an admin password or service-account key to this file.
