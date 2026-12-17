export async function prepareOffline() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return false;
  await navigator.serviceWorker.register(import.meta.env.BASE_URL + "sw.js", {
    updateViaCache: "none",
  });
  await navigator.serviceWorker.ready;
  return true;
}
