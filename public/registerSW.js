// Replaces the script vite-plugin-pwa would generate under this name; that one leaves a failed
// registration unhandled. The page works without the service worker, it is only not kept offline.
if ("serviceWorker" in navigator) {
  const base = new URL("./", document.currentScript.src).pathname;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch((error) => {
      console.warn("The offline copy could not be set up:", error.message);
    });
  });
}
