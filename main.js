import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
const KEY = "com.vadim.sheets/c/";
const ABIL = [["str", "Сила"], ["dex", "Ловкость"], ["con", "Телосложение"], ["int", "Интеллект"], ["wis", "Мудрость"], ["cha", "Харизма"]];
const SKILLS = [["Акробатика","dex"],["Анализ","int"],["Атлетика","str"],["Внимательность","wis"],["Выживание","wis"],["Выступление","cha"],["Запугивание","cha"],["История","int"],["Ловкость рук","dex"],["Магия","int"],["Медицина","wis"],["Обман","cha"],["Природа","int"],["Проницательность","wis"],["Религия","int"],["Скрытность","dex"],["Убеждение","cha"],["Уход за животными","wis"]];
const $ = id => document.getElementById(id);
let chars = {}, gm = false, player = "", current = localStorage.getItem("vadim-sheet"), tab = "main", editing = false, mode = 0, secret = false;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, on) => el("button", { textContent: text, onclick, className: on ? "on" : "" });
const sign = n => (n >= 0 ? "+" : "") + n;
const mod = (c, a) => Math.floor(((c.abil[a] ?? 10) - 10) / 2);
const die = n => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % n;
const blank = () => ({ name: "Новый герой", info: "", hp: 10, max: 10, ac: 10, speed: 30, prof: 2, abil: {}, saves: [], skills: {}, attacks: "", res: "", used: {}, notes: "", img: "" });

async function save(id, c) {
  chars[id] = c;
  try { await OBR.room.setMetadata({ [KEY + id]: c }); }
  catch { $("log").textContent = "Не сохранилось: память комнаты заполнена. Сократите заметки."; }
  render();
}
// Бросок: формула вида 2d6+3.
function dice(formula, times = 1) {
  let total = 0;
  for (const [, sg, n, sides, flat] of formula.replace(/\s/g, "").replace(/к|д/gi, "d").matchAll(/([+-]?)(?:(\d*)d(\d+)|(\d+))/gi)) {
    const k = sg === "-" ? -1 : 1;
    if (flat) total += k * Number(flat);
    else for (let i = 0; i < (Number(n) || 1) * times; i++) total += k * die(Number(sides));
  }
  return total;
}
function announce(text) {
  $("log").textContent = text;
  if (!secret) OBR.broadcast.sendMessage("com.vadim.sheets/roll", { text: player + " · " + text }, { destination: "REMOTE" });
}
function d20(c, label, bonus, damage) {
  const a = die(20), b = die(20);
  const n = mode > 0 ? Math.max(a, b) : mode < 0 ? Math.min(a, b) : a;
  let text = `${c.name}: ${label} ${n + bonus} (d20=${n}${mode ? ` из ${a} и ${b}` : ""} ${sign(bonus)})`;
  if (n === 20) text += " КРИТ!";
  if (n === 1) text += " провал";
  if (damage) text += `, урон ${dice(damage, n === 20 ? 2 : 1)}`;
  announce(text);
}

function editor(id, c) {
  const draft = structuredClone(c);
  const field = (title, prop, type = "text", obj = draft) => {
    const input = el(type === "area" ? "textarea" : "input", { value: obj[prop] ?? (type === "number" ? 10 : "") });
    if (type === "area") input.rows = 4; else input.type = type;
    input.oninput = () => { obj[prop] = type === "number" ? Number(input.value) : input.value; };
    return el("label", {}, title, input);
  };
  const saves = el("div", { className: "row" });
  const drawSaves = () => saves.replaceChildren("Владение спасбросками:", ...ABIL.map(([k, t]) =>
    btn(t, () => { draft.saves = draft.saves.includes(k) ? draft.saves.filter(x => x !== k) : [...draft.saves, k]; drawSaves(); }, draft.saves.includes(k))));
  drawSaves();
  const skills = el("div", { className: "grid two" });
  const drawSkills = () => skills.replaceChildren(...SKILLS.map(([name]) => {
    const level = draft.skills[name] ?? 0;
    return btn(["○ ", "● ", "◉ "][level] + name, () => { draft.skills[name] = (level + 1) % 3; if (!draft.skills[name]) delete draft.skills[name]; drawSkills(); }, level);
  }));
  drawSkills();
  const picture = btn(draft.img ? "Заменить картинку листа" : "Выбрать картинку листа", async () => {
    const [file] = await OBR.assets.downloadImages(false);
    if (file) { draft.img = file.image.url; picture.textContent = "Картинка выбрана ✔"; }
  });
  return el("div", {}, field("Имя", "name"), field("Класс и уровень", "info"),
    el("div", { className: "grid" }, field("Макс. HP", "max", "number"), field("КД", "ac", "number"), field("Скорость", "speed", "number"), field("Бонус мастерства", "prof", "number")),
    el("div", { className: "grid" }, ...ABIL.map(([k, t]) => field(t, k, "number", draft.abil))),
    saves, el("h4", { textContent: "Навыки (○ нет, ● владение, ◉ компетентность)" }), skills,
    field("Атаки, по одной в строке: Название; бонус; урон (Булава; +5; 1d6+3)", "attacks", "area"),
    field("Ресурсы: Название; сколько (Ячейки 1 круга; 4)", "res", "area"),
    field("Заметки, умения", "notes", "area"), picture,
    el("div", { className: "row" },
      btn("Сохранить", () => { editing = false; draft.hp = Math.min(draft.hp, draft.max); save(id, draft); }, true),
      btn("Отмена", () => { editing = false; render(); }),
      btn("Удалить героя", async e => {
        if (e.target.textContent !== "Точно удалить?") { e.target.textContent = "Точно удалить?"; return; }
        editing = false; delete chars[id];
        await OBR.room.setMetadata({ [KEY + id]: undefined });
        render();
      })));
}
const lines = text => text.split("\n").map(l => l.split(";").map(x => x.trim())).filter(p => p[0]);
const TABS = {
  main: ["Главное", (id, c) => {
    const hp = el("input", { placeholder: "-7 или +5" });
    hp.onkeydown = e => {
      const text = hp.value.trim(), n = Number(text);
      if (e.key !== "Enter" || !text || !Number.isFinite(n)) return;
      hp.blur();
      save(id, { ...c, hp: Math.max(0, Math.min(c.max, /^[+-]/.test(text) ? c.hp + n : n)) });
    };
    return [el("h4", { textContent: `HP ${c.hp} / ${c.max}   ·   КД ${c.ac}   ·   Скорость ${c.speed}` }), el("div", { className: "row" }, hp, "Enter"),
      el("div", { className: "row" }, btn("Инициатива " + sign(mod(c, "dex")), () => d20(c, "инициатива", mod(c, "dex")))),
      el("h4", { textContent: "Проверки" }), el("div", { className: "grid" }, ...ABIL.map(([k, t]) => btn(`${t} ${sign(mod(c, k))}`, () => d20(c, t, mod(c, k))))),
      el("h4", { textContent: "Спасброски" }), el("div", { className: "grid" }, ...ABIL.map(([k, t]) => {
        const bonus = mod(c, k) + (c.saves.includes(k) ? c.prof : 0);
        return btn(`${t} ${sign(bonus)}`, () => d20(c, "спасбросок: " + t, bonus), c.saves.includes(k));
      }))];
  }],
  skills: ["Навыки", (id, c) => [el("div", { className: "grid two" }, ...SKILLS.map(([name, a]) => {
    const level = c.skills[name] ?? 0, bonus = mod(c, a) + level * c.prof;
    return btn(`${name} ${sign(bonus)}`, () => d20(c, name, bonus), level);
  }))]],
  fight: ["Бой", (id, c) => [
    ...lines(c.attacks).map(([name, hit = "", damage = ""]) => el("div", { className: "row" },
      btn(`⚔ ${name} ${hit} ${damage}`, () => hit ? d20(c, name, Number(hit) || 0, damage) : announce(`${c.name}: ${name} — ${dice(damage)}`)))),
    ...lines(c.res).map(([name, count]) => {
      const max = Math.min(20, Number(count) || 1), used = c.used[name] ?? 0;
      return el("div", { className: "row" }, name, ...Array.from({ length: max }, (_, i) =>
        btn(i < max - used ? "●" : "○", () => save(id, { ...c, used: { ...c.used, [name]: i < max - used ? max - i : max - i - 1 } }))));
    }),
    el("div", { className: "row" }, btn("Долгий отдых", () => save(id, { ...c, hp: c.max, used: {} })))]],
  notes: ["Заметки", (id, c) => [el("div", { textContent: c.notes || "Пусто.", style: "white-space:pre-wrap" })]],
  sheet: ["Лист", (id, c) => {
    if (!c.img) return [el("p", { textContent: "Картинка листа не выбрана." })];
    const img = el("img", { src: c.img });
    img.onclick = () => img.classList.toggle("big");
    return [el("div", { style: "overflow:auto;max-height:500px" }, img)];
  }]
};
function render() {
  if (editing && $("view").dataset.editing === current) return;
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  const ids = Object.keys(chars).sort();
  if (!chars[current]) current = ids[0];
  $("who").replaceChildren(...ids.map(id => btn(chars[id].name, () => { current = id; editing = false; localStorage.setItem("vadim-sheet", id); render(); }, id === current)));
  if (gm) $("who").append(btn("+ Герой", () => { current = Date.now().toString(36); editing = true; save(current, blank()); }));
  const c = chars[current];
  $("view").dataset.editing = editing ? current : "";
  if (!c) { $("tabs").replaceChildren(); $("view").replaceChildren(gm ? "Нажмите «+ Герой»." : "Мастер ещё не добавил персонажей."); return; }
  if (editing) { $("tabs").replaceChildren(); $("view").replaceChildren(editor(current, c)); return; }
  $("tabs").replaceChildren(...Object.entries(TABS).map(([k, [title]]) => btn(title, () => { tab = k; render(); }, k === tab)),
    btn(["Помеха", "Обычный", "Преимущество"][mode + 1], () => { mode = mode === 1 ? -1 : mode + 1; render(); }, mode));
  if (gm) $("tabs").append(btn(secret ? "Тайный бросок" : "Видят все", () => { secret = !secret; render(); }, secret),
    btn("✎ Изменить", () => { editing = true; $("view").dataset.editing = ""; render(); }));
  $("view").replaceChildren(...TABS[tab][1](current, c));
}
const load = meta => {
  chars = Object.fromEntries(Object.entries(meta).filter(([k, v]) => k.startsWith(KEY) && v).map(([k, v]) => [k.slice(KEY.length), v]));
  render();
};
OBR.onReady(async () => {
  gm = (await OBR.player.getRole()) === "GM";
  player = await OBR.player.getName();
  OBR.room.onMetadataChange(load);
  load(await OBR.room.getMetadata());
});
