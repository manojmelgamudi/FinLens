import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LandingPage } from "@/src/features/landing/pages/LandingPage";
import "@/src/index.css";
import { Capacitor } from "@capacitor/core";
import { initViewportManager } from "@/src/features/core/utils/viewportManager";

console.log('FinLens Version: 1.0.32');

initViewportManager();

// Prevent native dragging of links, images, and other elements
window.addEventListener('dragstart', (e) => {
  e.preventDefault();
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
});

const rootElement = document.getElementById("root")!;
const root = createRoot(rootElement);

const isNative = Capacitor.isNativePlatform();
let path = window.location.pathname;

if (isNative) {
  // Violent unregister of any lingering Service Workers in the native app
  // Service Workers in Capacitor trap the app in old caches since it serves locally.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    }).catch((err) => console.log('SW unregister failed:', err));
  }
}

// If we are booting in the native app, force the path to /app
// so that the BrowserRouter (basename="/app") matches routes correctly.
if (isNative && (path === '/' || path === '/index.html')) {
  window.history.replaceState(null, '', '/app');
  path = '/app';
}

if (!isNative && (path === '/' || path === '/index.html')) {
  document.documentElement.classList.add('landing-page');
  root.render(
    <StrictMode>
      <LandingPage />
    </StrictMode>
  );
} else {
  document.documentElement.classList.remove('landing-page');
  // Dynamically import the main application to avoid loading
  // Firebase, OpenRouter, and heavy dependencies on the public landing page.
  import("@/src/App").then(({ default: App }) => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  }).catch(err => {
    console.error("Failed to load FinLens app:", err);
  });
}
