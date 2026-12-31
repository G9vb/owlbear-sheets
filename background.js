import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
OBR.onReady(() => OBR.broadcast.onMessage("com.vadim.sheets/roll", ({ data }) => { OBR.notification.show(data.text); }));
