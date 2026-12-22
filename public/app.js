const main = document.querySelector("main"),
  nav = document.querySelector("nav"),
  modal = document.querySelector("dialog");
let player,
  pending,
  sequence = 0,
  loginError,
  accounts = [],
  live,
  page = 0,
  filter = 0,
  q = "",
  selected,
  last;
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
function art(canvas, i) {
  i %= 6;
  const c = canvas.getContext("2d");
  let seed = i + 54,
    r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [hair, face, eye, trim] = [
    "512f22 f5b982 60b4ef 9d5330",
    "231837 473065 d87aff 8151db",
    "dcefff ffd1ac 287ad4 76c7ee",
    "351716 e79861 ff4c12 b42c17",
    "265837 86ca59 162b21 469542",
    "26243c f0b38f 9974ff 494665",
  ][i]
    .split(" ")
    .map((s) => "#" + s);
  c.translate(182, 72);
  c.scale(8, 8);
  for (let side = 0; side < 3; side++) {
    c.save();
    c.transform(
      ...[
        [1, -0.18, 0, 1, -2, -3],
        [0.58, 0.33, 0, 1, -6.64, -5.64],
        [1, -0.18, 0.58, 0.33, -6.64, -5.64],
      ][side],
    );
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) {
        let col = r() < 0.32 ? trim : hair;
        if (
          !side &&
          y >= 2 &&
          !(y === 2 && [0, 3, 7].includes(x)) &&
          !(y === 3 && x === 7)
        ) {
          col = face;
          if (y === 4 && [1, 2, 5, 6].includes(x))
            col = x === 1 || x === 6 ? "white" : eye;
          if (y === 6 && (x === 3 || x === 4)) col = "#542e30";
          if (i === 4)
            col =
              ((y === 3 || y === 4) && [1, 2, 5, 6].includes(x)) ||
              (y >= 5 && Math.abs(x - 3.5) < (y === 5 ? 1 : 2))
                ? eye
                : r() < 0.5
                  ? face
                  : trim;
          if (i === 1 && y > 4) col = hair;
        }
        c.fillStyle = col;
        c.fillRect(x, y, 1.04, 1.04);
        c.fillStyle =
          "rgba(0,0,0," + ((side === 1 ? 0.33 : 0) + r() * 0.12) + ")";
        c.fillRect(x, y, 1.04, 1.04);
      }
    c.restore();
  }
}
function go(p, id) {
  page = p;
  selected = id;
  filter = 0;
  q = "";
  render();
}
async function api(data) {
  const request = ++sequence;
  const headers = page === 3 ? { "x-player": String(selected) } : {};
  const res = await fetch(
      "/api",
      data
        ? {
            method: "POST",
            headers: { ...headers, "x-block": "1" },
            body: JSON.stringify(data),
          }
        : { headers },
    ),
    s = await res.json();
  if (request !== sequence && !data) return;
  if (s.error) {
    if (modal.open) {
      modal.querySelector("[role=alert]")?.remove();
      modal.insertAdjacentHTML(
        "beforeend",
        "<p role=alert>" + esc(s.error) + "</p>",
      );
      return;
    }
    toast.textContent = s.error;
    toast.hidden = false;
    setTimeout(() => (toast.hidden = true), 3500);
    return;
  }
  const json = JSON.stringify(s);
  if (!data && json === last) return;
  last = json;
  player = s.player?.id === selected ? s.player : null;
  const previous = accounts.find((a) => a.id === selected);
  loginError = s.loginError;
  accounts = s.accounts;
  live = s.live;
  const before = pending;
  pending = s.pending;
  if (pending) wizard();
  else if (before && data?.op !== "cancel") {
    const added = accounts.find((a) => a.id === before.id);
    if (added) {
      filter = 0;
      q = "";
      page = 0;
      popup(
        "3 / 3 · Fertig",
        "Konto verbunden",
        "<p>" +
          esc(added.name) +
          ' ist jetzt in deiner Kontenübersicht.</p><button class=primary onclick="modal.close();go(3,' +
          added.id +
          ')">Dashboard öffnen</button>',
      );
    } else
      popup(
        "Microsoft",
        "Anmeldung beendet",
        "<p>" +
          esc(loginError || "Die Anmeldung wurde abgebrochen.") +
          '</p><button onclick="add()">Erneut versuchen</button>',
      );
  } else if (data) modal.close();
  if (
    (!data || data.op === "sneak") &&
    page === 3 &&
    document.querySelector("#player")
  ) {
    const a = accounts.find((a) => a.id === selected);
    if (
      a &&
      a.busy === previous?.busy &&
      a.online === previous?.online &&
      a.code === previous?.code &&
      !loginError &&
      JSON.stringify(a.tasks) === JSON.stringify(previous.tasks)
    ) {
      if (JSON.stringify(a.logs) !== JSON.stringify(previous.logs))
        document.querySelector("pre").innerHTML = terminal(a.logs);
      drawPlayer(a);
    } else render();
    return;
  }
  render();
  if (data?.op === "send") document.querySelector("#command")?.focus();
}
const status = (a) =>
  '<span class="status ' +
  (a.online ? "green" : "") +
  '">' +
  (a.pending
    ? "Anmeldung"
    : a.busy
      ? "Verbinde …"
      : a.online
        ? "Online"
        : "Offline") +
  "</span>";
function cards() {
  const list = accounts.filter(
    (a) =>
      (!filter || !!a.online === (filter === 1)) &&
      a.name.toLowerCase().includes(q.toLowerCase()),
  );
  document.querySelector(".grid").innerHTML =
    list
      .map(
        (a) =>
          `<article onclick="go(3,${a.id})"><section><div class="identity"><div class="portrait tone${accounts.indexOf(a) % 6}"><canvas width="360" height="132" data-index="${accounts.indexOf(a)}"></canvas></div><div><h2>${esc(a.name)}</h2>${status(a)}</div><button class="remove" aria-label="Konto entfernen" onclick="event.stopPropagation();removeAccount(${a.id})">${icon("trash-2")}</button></div><p>${icon("server")}${esc(a.server || "Kein Server gewählt")}</p><p>${icon("clock-3")}${a.tasks.length} Routine${a.tasks.length === 1 ? "" : "n"}</p><button>Dashboard ${icon("arrow-right")}</button></section></article>`,
      )
      .join("") || "<p>Keine Konten gefunden.</p>";
  document.querySelectorAll("canvas").forEach((el) => {
    const i = +el.dataset.index,
      a = accounts[i];
    if (!live) return art(el, i);
    el.width = el.height = 40;
    const ctx = el.getContext("2d");
    ctx.fillStyle = "#cbdcff";
    ctx.font = "bold 20px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(a.name[0], 20, 27);
    const img = new Image();
    img.onload = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 40, 40);
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 40, 40);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 40, 40);
    };
    img.src = "/skin/" + a.id;
  });
  lucide.createIcons();
}
function routines(a) {
  return a.tasks
    .map(
      (t, index) =>
        `<div class=line><b>${esc(a.name)}</b> · Täglich ${t.time} · ${esc(t.cmd)} <button class=right onclick="api({op:'toggle',id:${a.id},index:${index}})">${t.active ? "Aktiv" : "Pausiert"}</button><button aria-label="Löschen" onclick="api({op:'delete',id:${a.id},index:${index}})">${icon("trash-2")}</button></div>`,
    )
    .join("");
}
function popup(label, title, body) {
  modal.innerHTML =
    "<div class=row><small>" +
    esc(label) +
    '</small><button aria-label="Schließen" onclick="dismiss()">×</button></div><h2>' +
    esc(title) +
    "</h2>" +
    body;
  if (!modal.open) modal.showModal();
}
function dismiss() {
  if (pending) api({ op: "cancel", id: pending.id });
  else modal.close();
}
modal.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
function wizard() {
  popup(
    "2 / 3 · Microsoft",
    "Gerät verbinden",
    pending.code
      ? '<p>Kopiere diesen einmaligen Code. Gib ihn nur auf der Microsoft-Seite ein und teile ihn mit niemandem.</p><button class=code onclick="copyCode(this)">' +
          esc(pending.code) +
          ' <small>Kopieren</small></button><a class=launch href="https://www.microsoft.com/link" target="_blank" rel="noopener noreferrer">Microsoft öffnen ↗</a><p>Wähle dort dein Konto und bestätige den Zugriff. Dieses Fenster geht automatisch weiter.</p><button onclick="dismiss()">Abbrechen</button>'
      : '<p>Gerätecode wird angefordert …</p><button onclick="dismiss()">Abbrechen</button>',
  );
}
async function copyCode(btn) {
  try {
    await navigator.clipboard.writeText(pending.code);
    btn.querySelector("small").textContent = "Kopiert";
  } catch {
    btn.querySelector("small").textContent = "Manuell kopieren";
  }
}
function removeAccount(id) {
  const a = accounts.find((x) => x.id === id);
  popup(
    "Konto entfernen",
    a.name + " entfernen?",
    "<p>Die Verbindung zum Server endet. Open AFK löscht die lokalen Anmeldedaten, Routinen und das Protokoll dieses Kontos.</p>" +
      (live
        ? '<p>Dein Microsoft-Konto bleibt bestehen. Einen erteilten Zugriff kannst du zusätzlich <a href="https://account.live.com/consent/Manage" target="_blank" rel="noopener noreferrer">bei Microsoft prüfen</a>.</p>'
        : "") +
      '<div class=line><button onclick="dismiss()">Abbrechen</button><button class=danger onclick="api({op: &quot;remove&quot;,id:' +
      id +
      '})">Konto löschen</button></div>',
  );
}
function add() {
  if (live)
    return popup(
      "1 / 3 · Minecraft Java",
      "Konto hinzufügen",
      '<p>Halte dein Microsoft-Konto mit Minecraft Java bereit. Im nächsten Schritt erhältst du einen Gerätecode.</p><p>Du meldest dich direkt bei Microsoft an. Open AFK speichert die Sitzung auf diesem PC.</p><button class=primary onclick="this.disabled=true;api({op:&quot;add&quot;})">Gerätecode anfordern</button>',
    );

  modal.innerHTML = `<div class=row><h2>Konto hinzufügen</h2><button onclick="modal.close()">×</button></div><p style="margin:18px 0">${live ? "Anmeldung über Microsoft für Minecraft Java. Folge dem angezeigten Gerätecode." : "Im Demo-Modus werden alle Verbindungen und Befehle simuliert."}</p><form class=line onsubmit="event.preventDefault();api({op:'add',name:this.nick?.value})">${live ? "" : "<input name=nick required maxlength=16 placeholder=Spielername>"}<button class=primary>${live ? "Mit Microsoft anmelden" : "Demo-Konto erstellen"}</button></form>`;
  modal.showModal();
}
function terminal(logs) {
  const labels = {
    app: "Open AFK",
    minecraft: "Minecraft",
    command: "Befehl",
    legacy: "Archiv",
  };
  return (
    logs
      .map((entry) => {
        const old = typeof entry === "string";
        const source =
          !old && Object.hasOwn(labels, entry.source) ? entry.source : "legacy";
        const time = old ? entry.slice(0, 8) : entry.time;
        const message = old ? entry.slice(10) : entry.message;
        return (
          '<span class="entry ' +
          source +
          '"><time>' +
          esc(time) +
          '</time><span class="origin">' +
          labels[source] +
          '</span><span class="message">' +
          esc(message) +
          "</span></span>"
        );
      })
      .join("") || "Keine Einträge"
  );
}
function drawPlayer(a) {
  const root = document.querySelector("#player");
  const state = player?.id === a.id ? player : null;
  if (!a.online || !state) {
    hideItem();
    delete root.dataset.snapshot;
    root.innerHTML =
      "<p>" +
      (a.online
        ? "Inventar wird geladen …"
        : "Schleichen und Inventar sind nach dem Beitritt verfügbar.") +
      "</p>";
    return;
  }
  const { slots, sneak, held } = state;
  const slot = (i) => {
    const item = slots[i];
    const active = held != null && i === 36 + held;
    const label = item ? item.name + " × " + item.count : "Leer";
    const src =
      "/item/" +
      (item && /^[a-z0-9_]+$/.test(item.id) ? item.id : "unknown") +
      "?v=2";
    const sprite = item
      ? '<span class="sprite ' +
        (item.glint ? "enchanted" : "") +
        '" style="--sprite:url(' +
        src +
        ')"><img alt="" src="' +
        src +
        '" onerror="this.parentNode.classList.add(&quot;missing&quot;);this.remove()"><span>' +
        esc(item.name.slice(0, 2)) +
        "</span></span>" +
        (item.count > 1 ? "<b>" + item.count + "</b>" : "")
      : "";
    return (
      '<button class="slot ' +
      (active ? "held" : "") +
      '" aria-label="' +
      esc(label) +
      '" ' +
      (item
        ? 'data-slot="' +
          i +
          '" onpointerenter="showItem(this)" onpointerleave="if(event.pointerType===&quot;mouse&quot;)hideItem()" onfocus="showItem(this)" onblur="hideItem()" onclick="showItem(this)"'
        : "disabled") +
      ">" +
      sprite +
      "</button>"
    );
  };
  const row = (start, n) =>
    Array.from({ length: n }, (_, i) => slot(i + start)).join("");

  const html =
    '<div class="row inventoryTitle"><h3>Live-Inventar</h3><button role=switch aria-label="Sneak" title="Schleichen ein- oder ausschalten" aria-checked="' +
    sneak +
    '" onclick="toggleSneak()">Sneak <span></span></button></div>' +
    "<div class=bag><div><small>Inventar · " +
    slots.slice(9, 45).filter(Boolean).length +
    " / 36</small><div class=slots>" +
    row(9, 27) +
    "</div><small>Schnellleiste</small><div class=slots>" +
    row(36, 9) +
    "</div></div>" +
    '<div><small>Rüstung · Nebenhand</small><div class="slots armor">' +
    row(5, 4) +
    slot(45) +
    "</div></div></div>";
  if (root.dataset.snapshot === html) return;
  hideItem();
  root.dataset.snapshot = html;
  root.innerHTML = html;
  lucide.createIcons({ root });
}
const tip = document.createElement("div");
tip.id = "itemInfo";
tip.hidden = true;
tip.setAttribute("role", "tooltip");
document.body.append(tip);
function hideItem() {
  tip.hidden = true;
  document.querySelector(".slot.picked")?.classList.remove("picked");
}
function showItem(btn) {
  const i = Number(btn.dataset.slot),
    item = player?.slots[i];
  hideItem();
  if (!item) return;
  btn.classList.add("picked");
  const level = (n) =>
    ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][n] || n;
  tip.innerHTML =
    "<strong>" +
    esc(item.name) +
    " × " +
    item.count +
    "</strong>" +
    (item.enchantments || [])
      .map((e) => "<div>" + esc(e.name) + " " + esc(level(e.level)) + "</div>")
      .join("") +
    (item.durability
      ? "<small>Haltbarkeit · " + item.durability.join(" / ") + "</small>"
      : "");
  tip.hidden = false;
  const r = btn.getBoundingClientRect();
  tip.style.left =
    Math.max(
      8,
      Math.min(
        innerWidth - tip.offsetWidth - 8,
        r.left + r.width / 2 - tip.offsetWidth / 2,
      ),
    ) + "px";
  tip.style.top =
    (r.top > tip.offsetHeight + 12
      ? r.top - tip.offsetHeight - 8
      : r.bottom + 8) + "px";
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".slot")) hideItem();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideItem();
});
window.addEventListener("scroll", hideItem);
window.addEventListener("resize", hideItem);
function toggleSneak() {
  api({ op: "sneak", id: selected, enabled: !player.sneak });
}
function render() {
  hideItem();
  nav.innerHTML =
    "<div class=brand>" +
    icon("layers-3") +
    "Open AFK</div>" +
    ["Konten", "Routinen", "Regeln"]
      .map(
        (n, i) =>
          `<button class="${page === i || (page === 3 && !i) ? "on" : ""}" onclick="go(${i})">${icon(["layout-grid", "clock-3", "book-open"][i])}${n}</button>`,
      )
      .join("") +
    '<span class="right status">' +
    (live ? "Live" : "Demo-Modus") +
    "</span>";
  let a = accounts.find((a) => a.id === selected);
  if (page === 3 && !a) page = 0;
  const online = accounts.filter((a) => a.online).length;
  if (!page) {
    main.innerHTML = `<div class=row><div><h1>Meine Konten</h1><p>${accounts.length} Minecraft-Konten · ${online} online · ${accounts.flatMap((a) => a.tasks).filter((t) => t.active).length} aktive Routinen</p></div><button class=primary onclick="add()">${icon("plus")} Konto hinzufügen</button></div><div class=tools>${["Alle", "Online", "Offline"].map((n, i) => `<button class="${filter === i ? "on" : ""}" onclick="filter=${i};render()">${n} <small>${[accounts.length, online, accounts.length - online][i]}</small></button>`).join("")}<label class=right>${icon("search")}<input type="search" aria-label="Konten suchen" placeholder="Konten suchen …" value="${esc(q)}" oninput="q=this.value;cards()"></label></div><div class=grid></div>`;
    cards();
  }
  if (page === 1)
    main.innerHTML =
      "<h1>Routinen</h1><p>Europe/Berlin · Neue Routinen im jeweiligen Dashboard anlegen.</p><div class=panel>" +
      (accounts.map(routines).join("") || "Keine Routinen") +
      "</div>";
  if (page === 2)
    main.innerHTML =
      "<h1>Regeln</h1><div class=panel><h2>Hinweise für den Bot-Betrieb</h2><p>1. Nutze nur eigene oder ausdrücklich freigegebene Konten.</p><p>2. Prüfe vor dem Beitritt die Regeln des Servers. Bots und mehrere Konten müssen dort erlaubt sein.</p><p>3. Vermeide Spam und beachte Wartezeiten für Befehle.</p><p>4. Gib Gerätecodes niemals weiter. Melde dich ausschließlich bei Microsoft an.</p></div>";
  if (page === 3)
    main.innerHTML = `<div class=row><button class=plain onclick="go(0)">← Alle Konten</button><button class=remove onclick="removeAccount(selected)">${icon("trash-2")} Entfernen</button></div><div class=row><h1>${esc(a.name)}</h1>${status(a)}</div>
 <div class=panel><h2>Server</h2><form class=line onsubmit="event.preventDefault();api({id:selected,op:'${a.online ? "leave" : "join"}',server:this.host.value})"><input name=host required placeholder="Serveradresse oder Host:Port" value="${esc(a.server)}" ${a.online || a.busy ? "readonly" : ""}><button class=primary ${a.busy ? "disabled" : ""}>${a.busy ? "Verbinde …" : a.online ? "Trennen" : "Beitreten"}</button></form>
 <div id=player></div><h3>Terminal</h3><pre role="log">${terminal(a.logs)}</pre><form class=line onsubmit="event.preventDefault();api({op:'send',id:selected,cmd:this.cmd.value})"><input id=command name=cmd maxlength=241 autocomplete=off required placeholder="${a.online ? "/help" : "Zuerst Server beitreten"}" ${a.online ? "" : "disabled"}><button ${a.online ? "" : "disabled"}>Senden</button></form></div>
 <div class=panel><h2>Routinen</h2><p>Täglich · Europe/Berlin · Verbindet sich bei Bedarf mit dem zuletzt gewählten Server.</p>${routines(a)}<form class=line onsubmit="event.preventDefault();api({op:'task',id:selected,time:this.t.value,cmd:this.cmd.value})"><input required type=time name=t value="18:00"><input required name=cmd placeholder="/daily"><button class=primary>Routine hinzufügen</button></form></div>`;
  if (page === 3) {
    drawPlayer(a);
    if (a.online && player?.id !== a.id) void api();
  }
  for (const x of accounts)
    if (x.code)
      main.insertAdjacentHTML(
        "afterbegin",
        "<div class=panel><h2>" +
          esc(x.name) +
          '</h2><p>Bestätige diesen Gerätecode nur für deine eigene Anmeldung. Gib ihn niemals weiter.</p><a href="https://www.microsoft.com/link" target=_blank rel=noopener>Bei Microsoft anmelden</a> · <strong>' +
          esc(x.code) +
          "</strong></div>",
      );
  lucide.createIcons();
}
api();
setInterval(() => api(), 2000);
