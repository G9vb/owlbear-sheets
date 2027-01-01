import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
const ID = "com.vadim.sheets/dice";
const path = name => new URL(name, location.href).pathname;
OBR.onReady(() => OBR.broadcast.onMessage("com.vadim.sheets/throw", async ({ data }) => {
  await OBR.popover.close(ID);
  const [width, height] = await Promise.all([OBR.viewport.getWidth(), OBR.viewport.getHeight()]);
  // Лоток с кубиками в правом нижнем углу, карту не блокирует.
  await OBR.popover.open({ id: ID, url: path("dice.html") + "?d=" + encodeURIComponent(JSON.stringify(data)),
    width: Math.min(480, width), height: Math.min(400, height), disableClickAway: true, hidePaper: true,
    anchorReference: "POSITION", anchorPosition: { left: width - 10, top: height - 80 },
    transformOrigin: { horizontal: "RIGHT", vertical: "BOTTOM" } });
}));
