import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/noto-sans-sc/400.css";
import "@fontsource/noto-sans-sc/500.css";
import "@fontsource/noto-sans-sc/700.css";
import "@fontsource/noto-serif-sc/500.css";
import "leaflet/dist/leaflet.css";
import App from "./App";
import { emailAuth } from "./services/emailAuth";
import EmailLogin from "./components/EmailLogin";
import { ConfirmDialogHost } from "./components/confirmDialog";
import { ThemeProvider } from "./components/ThemeService";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      {emailAuth ? <EmailLogin auth={emailAuth} /> : <App />}
      <ConfirmDialogHost />
    </ThemeProvider>
  </StrictMode>
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  });
}

if ("serviceWorker" in navigator && import.meta.env.DEV) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((registration) => void registration.unregister());
    });
    if ("caches" in window) {
      void caches.keys().then((keys) => {
        keys
          .filter((key) => key.startsWith("shared-memory-space"))
          .forEach((key) => void caches.delete(key));
      });
    }
  });
}
