// Public Firebase web-app configuration. Security must be enforced by Firestore Rules.
export const firebaseConfig = {
    apiKey: "AIzaSyD1bkVMeIL7dSWNB_QYcU6TcqOKjJpg46U",
    authDomain: "signal-bot-eb26b.firebaseapp.com",
    databaseURL: "https://signal-bot-eb26b-default-rtdb.firebaseio.com",
    projectId: "signal-bot-eb26b",
    storageBucket: "signal-bot-eb26b.firebasestorage.app",
    messagingSenderId: "545588640170",
    appId: "1:545588640170:web:ff99dd03006a90a1c293d3"
  };

export const cloudinaryConfig = {
  cloudName: "diqrjgobk",
  uploadPreset: "starcode" // unsigned upload preset; restrict allowed formats and size in Cloudinary
};

// Admin access is controlled by Firebase Authentication custom claims.
// Do not add an admin password or service-account key to this file.
