import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
import DiceBox from "https://cdn.jsdelivr.net/npm/@3d-dice/dice-box-threejs@0.0.12/dist/dice-box-threejs.es.js";
const data = JSON.parse(new URLSearchParams(location.search).get("d"));
const label = document.getElementById("text");
const show = () => { label.textContent = data.text; label.style.opacity = 1; };
const close = () => OBR.popover.close("com.vadim.sheets/dice");
OBR.onReady(async () => {
  document.body.onclick = close;
  try {
    if (data.throwing) {
      const box = new DiceBox("#tray", {
        assetPath: "https://cdn.jsdelivr.net/npm/@3d-dice/dice-box-threejs@0.0.12/public/",
        sounds: true, volume: 60, shadows: true, theme_surface: "green-felt", theme_colorset: "white",
        theme_material: "plastic", baseScale: 85, strength: 1.4
      });
      await box.initialize();
      await box.roll(data.throwing);
    }
  } finally {
    show();
    setTimeout(close, 3500);
  }
});
