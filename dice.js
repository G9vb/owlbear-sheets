import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
import DiceBox from "https://cdn.jsdelivr.net/npm/@3d-dice/dice-box-threejs@0.0.12/dist/dice-box-threejs.es.js";
const ID = "com.vadim.sheets/dice", label = document.getElementById("text");
let timer = null, turn = 0;
async function size(width, height) {
  await Promise.all([OBR.popover.setWidth(ID, width), OBR.popover.setHeight(ID, height)]);
}
OBR.onReady(async () => {
  // Мелкие кубики в просторном лотке меньше цепляются друг за друга.
  const box = new DiceBox("#tray", {
    assetPath: "https://cdn.jsdelivr.net/npm/@3d-dice/dice-box-threejs@0.0.12/public/",
    sounds: true, volume: 60, shadows: true, theme_surface: "green-felt", theme_colorset: "white",
    theme_material: "plastic", baseScale: 60, strength: 2, gravity_multiplier: 600
  });
  await box.initialize();
  const hide = () => { label.style.opacity = 0; box.clearDice(); size(1, 1); };
  document.body.onclick = hide;
  OBR.broadcast.onMessage(ID + "/show", async ({ data }) => {
    const mine = ++turn;
    clearTimeout(timer);
    label.style.opacity = 0;
    box.clearDice();
    await size(560, 440);
    if (data.throwing) await box.roll(data.throwing);
    if (mine !== turn) return;
    label.textContent = data.text;
    label.style.opacity = 1;
    timer = setTimeout(hide, 3000);
  });
  OBR.broadcast.sendMessage(ID + "/ready", {}, { destination: "LOCAL" });
});
