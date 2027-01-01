import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
const ID = "com.vadim.sheets/dice";
const path = name => new URL(name, location.href).pathname;
let ready = false, pending = null;
// Окно кубиков загружено заранее и свёрнуто в точку, поэтому бросок начинается сразу.
async function prepare() {
  const [width, height] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  await OBR.popover.open({ id: ID, url: path("dice.html"), width: 1, height: 1, disableClickAway: true, hidePaper: true,
    anchorReference: "POSITION", anchorPosition: { left: width - 10, top: height - 80 },
    transformOrigin: { horizontal: "RIGHT", vertical: "BOTTOM" } });
}
const send = data => OBR.broadcast.sendMessage(ID + "/show", data, { destination: "LOCAL" });
OBR.onReady(() => {
  OBR.broadcast.onMessage(ID + "/ready", () => {
    ready = true;
    if (pending) { send(pending); pending = null; }
  });
  OBR.broadcast.onMessage("com.vadim.sheets/throw", ({ data }) => {
    if (ready) return send(data);
    pending = data;
    prepare();
  });
  prepare().catch(console.error);
});
