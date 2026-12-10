// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDxJFMciVDFyQnhJgYckEUi96c9KZdQaDk",
  authDomain: "igymweb.firebaseapp.com",
  projectId: "igymweb",
  storageBucket: "igymweb.firebasestorage.app",
  messagingSenderId: "479568094609",
  appId: "1:479568094609:web:e7d81e86e01996a31fa630",
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

/** @type {Promise<void> | undefined} */
let appCheckPromise;

/**
 * Activate Firebase App Check (reCAPTCHA Enterprise / Fraud Defense) on demand.
 * Fails closed: throws when PUBLIC_FIREBASE_APP_CHECK_SITE_KEY is unset so
 * callers cannot silently submit without bot protection. The key is read at
 * runtime/build time via import.meta.env (PUBLIC_ prefix) as before.
 */
export async function ensureAppCheck() {
  if (typeof window === "undefined") return;
  const siteKey = import.meta.env.PUBLIC_FIREBASE_APP_CHECK_SITE_KEY?.trim();
  if (!siteKey) {
    throw new Error("Firebase App Check is not configured (missing PUBLIC_FIREBASE_APP_CHECK_SITE_KEY).");
  }

  if (!appCheckPromise) {
    appCheckPromise = import("firebase/app-check")
      .then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) => {
        initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(siteKey),
          isTokenAutoRefreshEnabled: true,
        });
      })
      .catch((err) => {
        // Allow the next submit to retry instead of caching the rejection.
        appCheckPromise = undefined;
        throw err;
      });
  }
  await appCheckPromise;
}