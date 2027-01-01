import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
const ID = "com.vadim.sheets/result";
let timer = null, queue = Promise.resolve();
// Слой на весь экран, который пропускает клики и сам закрывается.
async function show(data) {
  clearTimeout(timer);
  await OBR.modal.close(ID);
  await OBR.modal.open({ id: ID, url: new URL("result.html", location.href).pathname + "?d=" + encodeURIComponent(JSON.stringify(data)),
    fullScreen: true, hideBackdrop: true, hidePaper: true, disablePointerEvents: true });
  timer = setTimeout(() => OBR.modal.close(ID), data.natural === 20 ? 8000 : 6500);
}
OBR.onReady(() => OBR.broadcast.onMessage("com.vadim.sheets/throw", ({ data }) => {
  queue = queue.then(() => show(data)).catch(console.error);
}));
