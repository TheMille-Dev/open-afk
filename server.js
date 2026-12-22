const fs = require("fs"),
  http = require("http"),
  { Worker } = require("node:worker_threads");
process.umask(0o077);
const live = process.env.LIVE === "1",
  dir = ".private",
  file = dir + (live ? "/live" : "/demo"),
  bots = new Map();
fs.mkdirSync(dir, { recursive: true });
let accounts = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file))
  : live
    ? []
    : [
        "PixelFuchs",
        "EnderJay",
        "FrostByte",
        "LavaLeo",
        "Mooskopf",
        "SkyNox",
      ].map((name, id) => ({
        name,
        id,
        online: id % 2 === 0,
        server: ["play.hypixel.net", "gommehd.net", "play.cubecraft.net"][
          id % 3
        ],
        tasks:
          id === 1 || id === 5
            ? []
            : [{ time: "18:00", cmd: "/daily", active: true }],
        logs: [],
      }));

const prefix = (id) =>
  require("node:crypto")
    .createHash("sha1")
    .update(String(id))
    .digest("hex")
    .slice(0, 6);
function clearTokens(id) {
  if (!live) return;
  const key = prefix(id);
  if (accounts.some((x) => x.id !== id && prefix(x.id) === key))
    throw Error("Sitzungsdaten lassen sich nicht eindeutig zuordnen");
  for (const f of fs.readdirSync(dir)) {
    if (
      f.startsWith(key + "_") &&
      /^[a-f0-9]{6}_[a-z0-9]+-cache\.json$/.test(f)
    )
      fs.unlinkSync(dir + "/" + f);
  }
}
function initialize() {
  if (live)
    for (const a of accounts)
      if (a.pending || (a.busy && !a.uuid && a.name === "Microsoft"))
        clearTokens(a.id);
  if (live)
    accounts = accounts.filter(
      (a) => !(a.pending || (a.busy && a.name === "Microsoft" && !a.uuid)),
    );
  if (live)
    accounts.forEach((a) => {
      a.online = false;
      delete a.code;
      a.busy = false;
    });

  if (live && fs.existsSync(dir + "/pending")) {
    const id = Number(fs.readFileSync(dir + "/pending", "utf8"));
    if (Number.isSafeInteger(id) && !accounts.some((a) => a.id === id))
      clearTokens(id);
    fs.unlinkSync(dir + "/pending");
  }
  if (live && fs.existsSync(file)) save();
}
let loginError = "",
  pending = null;
if (require.main !== module) initialize();
async function complete(job, result) {
  if (job !== pending || job.ending) return;
  job.ending = true;
  await job.worker.terminate();
  pending = null;
  const { id } = job;
  if (
    !result.uuid ||
    !result.name ||
    accounts.some((a) => a.uuid === result.uuid || a.name === result.name)
  ) {
    loginError = result.cancel
      ? ""
      : result.uuid
        ? "Dieses Konto ist bereits hinzugefügt."
        : "Anmeldung fehlgeschlagen oder Code abgelaufen. Prüfe, ob dein Konto Minecraft Java besitzt.";
    try {
      clearTokens(id);
      fs.rmSync(dir + "/pending", { force: true });
    } catch {
      loginError = "Sitzungsdaten konnten nicht gelöscht werden.";
    }
    return;
  }
  accounts.push({
    id,
    uuid: result.uuid,
    name: result.name,
    skin: result.skin,
    skinTime: Date.now(),
    online: false,
    server: "",
    tasks: [],
    logs: [],
  });
  save();
  fs.rmSync(dir + "/pending", { force: true });
}
function startLogin() {
  if (pending) throw Error("Anmeldung läuft");
  let id = Date.now();
  const files = fs.readdirSync(dir);
  while (
    accounts.some((a) => a.id === id) ||
    files.some((f) => f.startsWith(prefix(id) + "_"))
  )
    id++;
  loginError = "";
  fs.writeFileSync(dir + "/pending", String(id));
  const worker = new Worker(require.resolve("./login.js"), { workerData: id });
  const job = (pending = { worker, id });
  worker.on("message", (m) => {
    if (m.code) job.code = m.code;
    else void complete(job, m);
  });
  worker.on("error", () => complete(job, {}));
  worker.on("exit", () => complete(job, {}));
}
async function skin(a, res) {
  try {
    if (!a || !/^[a-f0-9]{32}$/i.test(a.uuid)) throw Error();
    const get = async (url) => {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      if (!r.ok) throw Error();
      return r;
    };
    if (!a.skin || Date.now() - (a.skinTime || 0) > 3600000) {
      const profile = await (
        await get(
          "https://sessionserver.mojang.com/session/minecraft/profile/" +
            a.uuid,
        )
      ).json();
      a.skin = JSON.parse(
        Buffer.from(
          profile.properties.find((p) => p.name === "textures").value,
          "base64",
        ).toString(),
      ).textures.SKIN.url;
      a.skinTime = Date.now();
      save();
    }
    if (
      !/^https?:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]{32,64}$/i.test(
        a.skin,
      )
    )
      throw Error();
    const r = await get(a.skin.replace("http:", "https:"));
    res
      .writeHead(200, {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=900",
      })
      .end(Buffer.from(await r.arrayBuffer()));
  } catch {
    res.writeHead(404).end();
  }
}

function save() {
  fs.writeFileSync(
    file,
    JSON.stringify(accounts, (key, value) =>
      key === "code" ? undefined : value,
    ),
  );
}
function log(a, msg, source = "app") {
  a.logs.unshift({
    time: new Date().toLocaleTimeString("de-DE"),
    source,
    message: msg,
  });
  a.logs.length = Math.min(40, a.logs.length);
  save();
}
function send(a, cmd) {
  if (!a.online) throw Error("Zuerst Server beitreten");
  if (live) bots.get(a).chat(cmd);
  log(a, (live ? "Gesendet " : "Simuliert ") + cmd, "command");
}
function kickText(reason, depth = 0) {
  if (depth > 8 || reason == null) return "";
  if (typeof reason === "string") {
    if (!depth && /^[{[]/.test(reason)) {
      try {
        return kickText(JSON.parse(reason), 1);
      } catch {}
    }
    return reason;
  }
  if (Array.isArray(reason))
    return reason.map((part) => kickText(part, depth + 1)).join("");
  if (typeof reason !== "object") return String(reason);
  if (
    reason.type === "compound" ||
    reason.type === "string" ||
    reason.type === "list"
  )
    return kickText(reason.value, depth + 1);
  const text = reason.text ?? reason.translate ?? reason.value;
  return kickText(text, depth + 1) + kickText(reason.extra, depth + 1);
}
function join(a, cmd) {
  if (a.online) return cmd && send(a, cmd);
  if (a.busy || !a.server) throw Error("Verbindung derzeit nicht möglich");
  if (!live) {
    a.online = true;
    log(a, "Demo verbunden");
    if (cmd) send(a, cmd);
    return;
  }
  const [host, p] = a.server.split(":");
  a.busy = true;
  let b;
  try {
    b = require("mineflayer").createBot({
      host,
      port: Number(p) || 25565,
      username: String(a.id),
      profilesFolder: dir,
      auth: "microsoft",
      onMsaCode: (d) => {
        if (bots.get(a) === b) a.code = d.user_code;
      },
    });
  } catch {
    a.busy = false;
    throw Error("Verbindung konnte nicht gestartet werden");
  }
  bots.set(a, b);
  function finish(reason, source = "app") {
    if (bots.get(a) !== b) return;
    bots.delete(a);
    a.online = a.busy = false;
    delete a.code;
    log(a, reason, source);
  }
  log(a, "Verbinde mit " + a.server);
  b.once("spawn", () => {
    if (bots.get(a) !== b) return b.quit();
    a.busy = false;
    a.online = true;
    delete a.code;
    log(a, "Verbunden");
    if (cmd) send(a, cmd);
  });
  b.on(
    "messagestr",
    (s) => bots.get(a) === b && log(a, s.slice(0, 300), "minecraft"),
  );
  b.on("error", (e) => {
    if (bots.get(a) !== b) return;
    finish(
      {
        ENOTFOUND: "Server nicht gefunden",
        ECONNREFUSED: "Server lehnt Verbindung ab",
        ETIMEDOUT: "Zeitüberschreitung",
      }[e.code] ||
        "Verbindung fehlgeschlagen. Anmeldung und Serverversion prüfen.",
    );
    b.quit();
  });
  b.on("kicked", (reason) =>
    finish(
      "Vom Server getrennt · " +
        (kickText(reason) || "Verbindung beendet").slice(0, 300),
      "minecraft",
    ),
  );
  b.on("end", () => finish("Verbindung beendet"));
}

const { describe, texture } = require("./items");
const demoSneak = new WeakSet();
const sampleSlots = [];
for (const [i, name, count] of [
  [5, "Iron Helmet", 1],
  [9, "Cobblestone", 64],
  [10, "Oak Log", 27],
  [11, "Diamond", 4],
  [17, "Bread", 12],
  [36, "Iron Pickaxe", 1],
  [37, "Diamond Sword", 1],
  [38, "Torch", 48],
  [44, "Water Bucket", 1],
  [45, "Shield", 1],
])
  sampleSlots[i] = { displayName: name, count };
sampleSlots[37].enchants = [
  { name: "sharpness", lvl: 5 },
  { name: "unbreaking", lvl: 3 },
];
function playerState(bot) {
  const slots = bot.inventory.slots;
  return {
    sneak: bot.getControlState("sneak"),
    held: bot.quickBarSlot,
    slots: Array.from({ length: 46 }, (_, i) => {
      const item = i >= 5 && slots[i];
      return item ? describe(item, bot.registry) : null;
    }),
  };
}
function dashboardState(id) {
  const a = accounts.find((a) => String(a.id) === id);
  if (!a?.online) return null;
  const bot = live
    ? bots.get(a)
    : {
        inventory: { slots: sampleSlots },
        quickBarSlot: 0,
        getControlState: () => demoSneak.has(a),
      };
  return bot ? { id: a.id, ...playerState(bot) } : null;
}
async function action({ op, id, enabled, server, cmd, time, index, name }) {
  if (op === "add") {
    if (live) return startLogin();
    loginError = "";
    const a = {
      pending: live,
      id: Date.now(),
      name: live
        ? "Microsoft"
        : String(name || "")
            .trim()
            .slice(0, 16),
      tasks: [],
      logs: [],
      server: "",
      busy: live,
    };
    if (!live && accounts.some((x) => x.name === a.name))
      throw Error("Konto bereits vorhanden");
    if (!a.name) throw Error("Name fehlt");
    accounts.push(a);
    return;
  }
  if (op === "cancel" && pending?.id === id && pending)
    return complete(pending, { cancel: true });

  const a = accounts.find((a) => a.id === id);
  if (!a || a.busy || a.pending) throw Error("Konto nicht verfügbar");
  if (op === "remove") {
    const bot = bots.get(a);
    bots.delete(a);
    bot?.quit();
    a.online = false;
    clearTokens(id);
    accounts = accounts.filter((x) => x !== a);
    return;
  }
  if (["send", "task"].includes(op) && typeof cmd !== "string")
    throw Error("Befehl fehlt");
  if (["send", "task"].includes(op) && !/^\/[^\r\n]{1,240}$/.test(cmd))
    throw Error("Befehl mit / beginnen");
  if (op === "join" && !a.online) {
    if (
      typeof server !== "string" ||
      server.length > 255 ||
      /:0+$/.test(server) ||
      Number(server.split(":")[1]) > 65535
    )
      throw Error("Serveradresse prüfen");
    if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(server))
      throw Error("Serveradresse prüfen");
    a.server = server;
    join(a);
  }
  if (op === "sneak") {
    if (!a.online || typeof enabled !== "boolean")
      throw Error("Zum Schleichen zuerst verbinden");
    if (live) bots.get(a).setControlState("sneak", enabled);
    else if (enabled) demoSneak.add(a);
    else demoSneak.delete(a);
    return;
  }
  if (op === "leave") {
    demoSneak.delete(a);
    const bot = bots.get(a);
    bots.delete(a);
    bot?.quit();
    a.online = false;
    log(a, "Getrennt");
  }
  if (op === "send") send(a, cmd);
  if (op === "task") {
    if (!a.server || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      throw Error("Zuerst Server verbinden und Uhrzeit prüfen");
    a.tasks.push({ cmd, time, active: true });
  }
  if (
    ["toggle", "delete"].includes(op) &&
    (!Number.isInteger(index) || !a.tasks[index])
  )
    throw Error("Routine fehlt");
  if (op === "toggle") a.tasks[index].active = !a.tasks[index].active;
  if (op === "delete") a.tasks.splice(index, 1);
}
function tick(date = new Date()) {
  const now = date.toLocaleString("sv-SE", { timeZone: "Europe/Berlin" });
  for (const a of accounts)
    for (const t of a.tasks)
      if (
        t.active &&
        t.time === now.slice(11, 16) &&
        t.last !== now.slice(0, 10)
      ) {
        t.last = now.slice(0, 10);
        save();
        try {
          join(a, t.cmd);
        } catch (e) {
          log(a, e.message);
        }
      }
}
if (require.main === module) {
  setInterval(tick, 5000);
  http
    .createServer(async (req, res) => {
      const url = req.url;
      if (
        live &&
        !["localhost:3210", "127.0.0.1:3210"].includes(req.headers.host)
      )
        return res.writeHead(403).end();
      if (live && url.startsWith("/skin/"))
        return skin(
          accounts.find((a) => String(a.id) === url.slice(6)),
          res,
        );
      if (url.startsWith("/item/")) {
        try {
          const png = await texture(url.slice(6).replace(/\?v=2$/, ""));
          if (png)
            return res
              .writeHead(200, {
                "Content-Type": "image/png",
                "Cache-Control": "private, max-age=3600",
              })
              .end(png);
        } catch {}
        return res.writeHead(404).end();
      }
      if (url === "/api") {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        try {
          if (req.method === "POST") {
            if (req.headers["x-block"] !== "1") throw Error();
            let body = "";
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 4096) throw Error();
            }
            await action(JSON.parse(body));
            save();
          }
          res.end(
            JSON.stringify({
              player: dashboardState(req.headers["x-player"]),
              accounts,
              live,
              loginError,
              pending: pending && { id: pending.id, code: pending.code },
            }),
          );
        } catch (e) {
          res
            .writeHead(400)
            .end(JSON.stringify({ error: e.message || "Fehler" }));
        }
      } else if (
        [
          "/",
          "/app.js",
          "/lucide.min.js",
          "/style.css",
          "/inter.woff2",
        ].includes(url)
      ) {
        res.setHeader(
          "Content-Type",
          url === "/"
            ? "text/html; charset=utf-8"
            : url.endsWith("woff2")
              ? "font/woff2"
              : url.endsWith("css")
                ? "text/css"
                : "text/javascript",
        );
        fs.createReadStream(
          "public" + (url === "/" ? "/index.html" : url),
        ).pipe(res);
      } else res.writeHead(404).end();
    })
    .listen(
      live ? 3210 : Number(process.env.PORT || 3210),
      "127.0.0.1",
      onListening,
    );
} else
  module.exports = {
    tick,
    action,
    playerState,
    dashboardState,
    getAccounts: () => accounts,
    getPending: () => pending,
  };

function onListening() {
  initialize();
  process.send?.("ready");
  const url = "http://127.0.0.1:" + this.address().port;
  console.log(
    "Open AFK " + (live ? "Live" : "Demo"),
    url,
    "\nZum Beenden Strg+C drücken.",
  );
  if (!process.argv.includes("--open")) return;
  const [cmd, ...args] =
    process.platform === "win32"
      ? ["rundll32.exe", "url.dll,FileProtocolHandler", url]
      : [process.platform === "darwin" ? "open" : "xdg-open", url];
  require("node:child_process")
    .spawn(cmd, args, { stdio: "ignore" })
    .on("error", () => console.log("Bitte im Browser öffnen", url));
}
