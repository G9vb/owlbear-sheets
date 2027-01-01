import OBR from "https://cdn.jsdelivr.net/npm/@owlbear-rodeo/sdk@3.1.0/+esm";
const KEY = "com.vadim.sheets/c/";
const ABIL = [["str", "Сила"], ["dex", "Ловкость"], ["con", "Телосложение"], ["int", "Интеллект"], ["wis", "Мудрость"], ["cha", "Харизма"]];
const SKILLS = [["Акробатика","dex"],["Анализ","int"],["Атлетика","str"],["Внимательность","wis"],["Выживание","wis"],["Выступление","cha"],["Запугивание","cha"],["История","int"],["Ловкость рук","dex"],["Магия","int"],["Медицина","wis"],["Обман","cha"],["Природа","int"],["Проницательность","wis"],["Религия","int"],["Скрытность","dex"],["Убеждение","cha"],["Уход за животными","wis"]];
const ICONS = ["🤸","🔍","🏋","👁","🏕","🎭","😠","📜","🖐","🔮","⚕","🃏","🌿","🧠","⛪","🥷","🗣","🐾"];
const $ = id => document.getElementById(id);
let chars = {}, gm = false, player = "", current = localStorage.getItem("vadim-sheet"), tab = "main", editing = false, mode = 0, secret = false;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, on) => el("button", { textContent: text, onclick, className: on ? "on" : "" });
const sign = n => (n >= 0 ? "+" : "") + n;
const mod = (c, a) => Math.floor(((c.abil[a] ?? 10) - 10) / 2);
const die = n => 1 + crypto.getRandomValues(new Uint32Array(1))[0] % n;
const blank = () => ({ name: "Новый герой", info: "", hp: 10, max: 10, ac: 10, speed: 30, prof: 2, abil: {}, saves: [], skills: {}, attacks: [], res: "", used: {}, notes: [], inv: [], img: "" });

async function save(id, c) {
  chars[id] = c;
  try { await OBR.room.setMetadata({ [KEY + id]: c }); }
  catch { $("log").textContent = "Не сохранилось: память комнаты заполнена. Сократите заметки."; }
  render();
}
// Свои 3D-кубики: значения выпадают здесь, а кубики у всех падают ровно на них.
const ME = "com.vadim.sheets";
const notation = text => (text || "").toLowerCase().replace(/\s/g, "").replace(/[кд]/g, "d");
// Смайлик по тому, что бросалось.
function emoji(what) {
  if (what.endsWith(", крит")) return "💥";
  if (what.endsWith(", урон")) return "🩸";
  if (what.startsWith("спасбросок")) return "🛡";
  if (what === "инициатива") return "⚡";
  const ability = ABIL.findIndex(([, name]) => name === what);
  if (ability >= 0) return ["💪", "🏹", "❤️", "📚", "🦉", "🗣"][ability];
  const skill = SKILLS.findIndex(([name]) => name === what);
  return skill >= 0 ? ICONS[skill] : "🎯";
}
function roll(label, formula) {
  if (!formula) return;
  let total = 0, natural = 0, bonus = 0;
  const dice = [], values = [];
  for (const [, sg, n, sides, keep, flat] of formula.matchAll(/([+-]?)(?:(\d*)d(\d+)(k[hl]1)?|(\d+))/g)) {
    const k = sg === "-" ? -1 : 1;
    if (flat) { total += k * Number(flat); bonus += k * Number(flat); continue; }
    const count = Math.min(Number(n) || 1, 20), got = Array.from({ length: count }, () => die(Number(sides)));
    dice.push(`${count}d${sides}`);
    values.push(...got);
    const kept = keep === "kh1" ? Math.max(...got) : keep === "kl1" ? Math.min(...got) : got.reduce((a, b) => a + b, 0);
    total += k * kept;
    if (sides === "20") natural = kept;
  }
  // Показываем только имя персонажа и итог.
  const cut = label.indexOf(": "), who = label.slice(0, cut), what = label.slice(cut + 2);
  $("log").textContent = "🎲 …";
  setTimeout(() => { $("log").textContent = `${who} · ${emoji(what)} ${what.toUpperCase()}: ${sum ? sum + " = " : ""}${total}`; }, 2200);
  // «Выпало + модификатор», например 15 + 3.
  const sum = bonus ? `${total - bonus} ${bonus > 0 ? "+" : "−"} ${Math.abs(bonus)}` : "";
  // Скрытые броски возможны только у мастера.
  OBR.broadcast.sendMessage(ME + "/throw", { who, what: `${emoji(what)} ${what}`, total, natural, sum,
      throwing: dice.length ? `${dice.join("+")}@${values.join(",")}` : "" },
    { destination: gm && secret ? "LOCAL" : "ALL" });
}
const announce = text => { $("log").textContent = text; };
const d20 = (c, label, bonus) => roll(`${c.name}: ${label}`, (mode ? "2d20" + (mode > 0 ? "kh1" : "kl1") : "d20") + (bonus ? sign(bonus) : ""));
// Крит удваивает кости урона.
const critical = formula => formula.replace(/(\d*)d(\d+)/g, (_, n, sides) => (Number(n) || 1) * 2 + "d" + sides);
const attacksOf = c => Array.isArray(c.attacks) ? c.attacks : String(c.attacks || "").split("\n").filter(Boolean)
  .map(l => { const [n, hit = "", dmg = ""] = l.split(";").map(x => x.trim()); return { n, type: "hit", hit, dmg }; });
const notesOf = c => Array.isArray(c.notes) ? c.notes : c.notes ? [{ n: "Заметки", type: "note", text: c.notes }] : [];
const opened = new Set();
const NOTE = { spell: ["✨", "Заклинание без урона и лечения", "#a970ff"], feat: ["⭐", "Умение", "#ffd45e"], note: ["📝", "Заметка", "#6b7394"] };

// Редактор списка: строки с полями, «+» и «✕».
function rows(title, list, fields, empty) {
  const box = el("div");
  const draw = () => box.replaceChildren(el("h4", { textContent: title }), ...list.map((item, i) => el("div", { className: "card" },
    ...fields.map(([prop, hint, options]) => {
      const input = options ? el("select", {}, ...Object.entries(options).map(([value, textContent]) => el("option", { value, textContent })))
        : el(prop === "text" ? "textarea" : "input", { placeholder: hint });
      input.value = item[prop] ?? "";
      input.oninput = () => { item[prop] = input.value; };
      return input;
    }), btn("✕ Убрать", () => { list.splice(i, 1); draw(); }))),
    btn("+ Добавить", () => { list.push({ ...empty }); draw(); }));
  draw();
  return box;
}

function editor(id, c) {
  const draft = structuredClone(c);
  draft.attacks = structuredClone(attacksOf(c));
  draft.notes = structuredClone(notesOf(c));
  draft.inv ??= [];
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
  return el("div", {}, field("Имя", "name"), field("Класс и уровень", "info"),
    el("div", { className: "grid" }, field("Макс. HP", "max", "number"), field("КД", "ac", "number"), field("Скорость", "speed", "number"), field("Бонус мастерства", "prof", "number")),
    el("div", { className: "grid" }, ...ABIL.map(([k, t]) => field(t, k, "number", draft.abil))),
    saves, el("h4", { textContent: "Навыки (○ нет, ● владение, ◉ компетентность)" }), skills,
    rows("Атаки и заклинания", draft.attacks, [["n", "Название"], ["type", "", { hit: "Бросок на попадание", save: "Цель делает спасбросок" }],
      ["hit", "Бонус попадания (+5)"], ["dc", "Спасбросок (Тел СЛ 13)"], ["dmg", "Урон (1d8+3)"]], { n: "", type: "hit", hit: "+0", dc: "", dmg: "" }),
    rows("Заметки и умения", draft.notes, [["n", "Название"], ["type", "", Object.fromEntries(Object.entries(NOTE).map(([k, v]) => [k, v[0] + " " + v[1]]))], ["text", "Описание"]], { n: "", type: "spell", text: "" }),
    rows("Инвентарь", draft.inv, [["n", "Предмет"], ["q", "Количество"], ["text", "Описание"]], { n: "", q: 1, text: "" }),
    field("Ресурсы: Название; сколько (Ячейки 1 круга; 4)", "res", "area"),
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
    const ratio = c.max > 0 ? Math.max(0, Math.min(1, c.hp / c.max)) : 0;
    const hp = el("input", { placeholder: "-7 или +5" });
    hp.onkeydown = e => {
      const text = hp.value.trim(), n = Number(text);
      if (e.key !== "Enter" || !text || !Number.isFinite(n)) return;
      hp.blur();
      save(id, { ...c, hp: Math.max(0, Math.min(c.max, /^[+-]/.test(text) ? c.hp + n : n)) });
    };
    const fill = el("i");
    fill.style.width = ratio * 100 + "%";
    fill.style.background = ratio > 0.5 ? "#4caf50" : ratio > 0.25 ? "#f0a020" : "#e53935";
    return [el("div", { className: "card" },
        el("div", { className: "row" }, el("b", { textContent: `❤ ${c.hp} / ${c.max}` }), hp, el("span", { className: "tag", textContent: "🛡 КД " + c.ac }), el("span", { className: "tag", textContent: "👣 " + c.speed })),
        el("div", { className: "bar" }, fill)),
      el("div", { className: "row" }, btn("⚡ Инициатива " + sign(mod(c, "dex")), () => d20(c, "инициатива", mod(c, "dex"))), el("span", { textContent: c.info })),
      el("div", { className: "cols" },
        el("div", {}, el("h4", { textContent: "Характеристики" }), ...ABIL.map(([k, t]) =>
          btn(`${t}  ${c.abil[k] ?? 10} (${sign(mod(c, k))})`, () => d20(c, t, mod(c, k))))),
        el("div", {}, el("h4", { textContent: "Спасброски" }), ...ABIL.map(([k, t]) => {
          const bonus = mod(c, k) + (c.saves.includes(k) ? c.prof : 0);
          return btn(`${c.saves.includes(k) ? "● " : "○ "}${t} ${sign(bonus)}`, () => d20(c, "спасбросок: " + t, bonus), c.saves.includes(k));
        })))];
  }],
  skills: ["Навыки", (id, c) => [el("div", { className: "grid two" }, ...SKILLS.map(([name, a], i) => {
    const level = c.skills[name] ?? 0, bonus = mod(c, a) + level * c.prof;
    return btn(`${ICONS[i]} ${name}  ${sign(bonus)}`, () => d20(c, name, bonus), level);
  }))]],
  fight: ["Бой", (id, c) => [
    ...attacksOf(c).map(a => {
      const dmg = notation(a.dmg), save = a.type === "save", hit = Number(a.hit) || 0;
      const big = (icon, title, value, cls, action) => {
        const b = btn("", action);
        b.className = "act " + cls;
        b.append(el("small", { textContent: icon + " " + title }), el("span", { textContent: value }));
        return b;
      };
      return el("div", { className: "card attack" + (save ? " save" : "") },
        el("div", { className: "title" }, (save ? "🌀 " : "⚔ ") + a.n),
        save ? el("div", { className: "dc", textContent: "Цель спасается: " + (a.dc || "—") }) : "",
        el("div", { className: "acts" },
          save ? "" : big("🎯", "Попадание", sign(hit), "hit", () => d20(c, a.n, hit)),
          dmg ? big("🩸", "Урон", dmg, "dmg", () => roll(`${c.name}: ${a.n}, урон`, dmg)) : "",
          dmg && !save ? big("💥", "Крит", critical(dmg), "crit", () => roll(`${c.name}: ${a.n}, крит`, critical(dmg))) : ""));
    }),
    ...lines(c.res).map(([name, count]) => {
      const max = Math.min(20, Number(count) || 1), used = c.used[name] ?? 0;
      return el("div", { className: "row" }, name, ...Array.from({ length: max }, (_, i) =>
        btn(i < max - used ? "●" : "○", () => save(id, { ...c, used: { ...c.used, [name]: i < max - used ? max - i : max - i - 1 } }))));
    }),
    el("div", { className: "row" }, btn("Долгий отдых", () => save(id, { ...c, hp: c.max, used: {} })))]],
  notes: ["Заметки", (id, c) => Object.entries(NOTE).flatMap(([type, [icon, title, color]]) => {
    const list = notesOf(c).filter(n => (NOTE[n.type] ? n.type : "note") === type);
    if (!list.length) return [];
    return [el("h4", { textContent: `${icon} ${title}` }), ...list.map(note => {
      const key = id + note.n;
      const card = el("details", { open: opened.has(key) }, el("summary", { textContent: note.n }), el("p", { textContent: note.text }));
      card.ontoggle = () => { if (card.open) opened.add(key); else opened.delete(key); };
      card.style.borderLeftColor = color;
      return card;
    })];
  })],
  inv: ["Инвентарь", (id, c) => {
    const items = c.inv ?? [];
    const change = (i, delta) => save(id, { ...c, inv: items.map((x, n) => n === i ? { ...x, q: Math.max(0, (Number(x.q) || 0) + delta) } : x) });
    const name = el("input", { placeholder: "Новый предмет" });
    return [...items.map((item, i) => el("div", { className: "card" },
        el("div", { className: "row" }, el("b", { textContent: `🎒 ${item.n} × ${item.q}` }), btn("−", () => change(i, -1)), btn("+", () => change(i, 1)),
          btn("✕", () => save(id, { ...c, inv: items.filter((_, n) => n !== i) }))),
        el("div", { textContent: item.text || "" }))),
      el("div", { className: "row" }, name, btn("Добавить", () => {
        if (!name.value.trim()) return;
        const inv = [...items, { n: name.value.trim(), q: 1, text: "" }];
        name.blur(); save(id, { ...c, inv });
      }))];
  }],
};
function render() {
  if (editing && $("view").dataset.editing === current) return;
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  const ids = Object.keys(chars).sort();
  if (!chars[current]) current = ids[0];
  $("who").replaceChildren(...ids.map(id => btn(chars[id].name, () => { current = id; editing = false; localStorage.setItem("vadim-sheet", id); render(); }, id === current)));
  if (gm && chars[current]) {
    const pen = btn("✎", () => { editing = true; $("view").dataset.editing = ""; render(); }, editing);
    pen.title = "Изменить";
    $("who").prepend(pen);
  }
  if (gm) $("who").append(btn("+ Герой", () => { current = Date.now().toString(36); editing = true; save(current, blank()); }));
  const c = chars[current];
  $("view").dataset.editing = editing ? current : "";
  if (!c) { $("tabs").replaceChildren(); $("view").replaceChildren(gm ? "Нажмите «+ Герой»." : "Мастер ещё не добавил персонажей."); return; }
  if (editing) { $("tabs").replaceChildren(); $("view").replaceChildren(editor(current, c)); return; }
  if (!TABS[tab]) tab = "main";
  $("tabs").replaceChildren(...Object.entries(TABS).map(([k, [title]]) => btn(title, () => { tab = k; render(); }, k === tab)),
    btn(["Помеха", "Обычный", "Преимущество"][mode + 1], () => { mode = mode === 1 ? -1 : mode + 1; render(); }, mode));
  if (gm) $("tabs").append(btn(secret ? "Тайный бросок" : "Видят все", () => { secret = !secret; render(); }, secret));
  if (!TABS[tab]) tab = "main";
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
