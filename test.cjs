const { chromium } = require("playwright-core");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
const { fork } = require("node:child_process");
const { once } = require("node:events");
const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "open-afk-"));
const url = "http://127.0.0.1:31678";
let child;
async function start() {
  child = fork(path.resolve("server.js"), [], {
    cwd: dir,
    env: { ...process.env, LIVE: "0", PORT: "31678" },
  });
  await once(child, "message");
}
async function stop() {
  child.kill();
  await once(child, "exit");
}
test("Open AFK Demo", { timeout: 45000 }, async (t) => {
  fs.cpSync(path.resolve("public"), path.join(dir, "public"), {
    recursive: true,
  });
  t.after(async () => {
    if (child?.exitCode === null && !child.killed) await stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await start();
  const post = (data) =>
    fetch(url + "/api", {
      method: "POST",
      headers: { "x-block": "1" },
      body: JSON.stringify(data),
    });
  await t.test(
    "Reject unauthorized writes, invalid commands, ports and paths",
    async () => {
      assert.equal((await fetch(url + "/api", { method: "POST" })).status, 400);
      for (const data of [
        { op: "send", id: 0, cmd: "hello" },
        { op: "join", id: 1, server: "abc:99999" },
        { op: "join", id: 1, server: "localhost:0" },
        { op: "delete", id: 0, index: -1 },
      ])
        assert.equal((await post(data)).status, 400);
      assert.equal((await fetch(url + "/.private/demo")).status, 404);
    },
  );
  const b = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (process.platform === "win32"
        ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
        : "/usr/bin/chromium"),
    args: ["--no-sandbox"],
  });
  t.after(() => b.close());
  for (const width of [1440, 375]) {
    await t.test("UI " + width, async () => {
      const p = await b.newPage({ viewport: { width, height: 950 } });
      p.setDefaultTimeout(3500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const click = (text) =>
        p.getByText(text, { exact: true }).first().click();
      const fits = async () =>
        assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
      await p.route("**/item/**", (route) =>
        route.fulfill({
          contentType: "image/png",
          body: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
            "base64",
          ),
        }),
      );
      await p.goto(url);
      await p.waitForSelector("canvas");
      await fits();
      if (width === 1440 && process.env.SCREENSHOT)
        await p.screenshot({ path: "docs/dashboard.png" });
      await p.locator(".tools button").nth(1).click();
      assert.equal(await p.locator("article").count(), 3);
      await p.fill("[type=search]", "pixel");
      assert.equal(await p.locator("article").count(), 1);
      await p.fill("[type=search]", "");
      await p.locator(".tools button").first().click();
      await click("Konto hinzufügen");
      const name = "Tester" + width;
      await p.fill("[name=nick]", name);
      await click("Demo-Konto erstellen");
      await click(name);
      await p.fill("[name=host]", "localhost");
      await click("Beitreten");
      await p.waitForSelector('pre:has-text("Demo verbunden")');
      assert.equal(await p.locator(".slot").count(), 41);
      await p.waitForFunction(
        () =>
          document.querySelectorAll(".sprite img").length === 10 &&
          [...document.querySelectorAll(".sprite img")].every(
            (img) =>
              img.naturalWidth > 0 &&
              img.offsetWidth > 10 &&
              img.offsetHeight > 10,
          ),
      );
      await p.locator('.slot[aria-label="Diamond × 4"]').click();
      await p.waitForSelector('#itemInfo:has-text("Diamond × 4")');
      await p.locator(".enchanted").locator("..").click();
      await p.waitForSelector('#itemInfo:has-text("Sharpness V")');
      await p.keyboard.press("Escape");
      assert.equal(await p.locator("#itemInfo").isVisible(), false);
      const toggle = p.getByRole("switch", { name: "Sneak" });
      await toggle.click();
      await p.waitForSelector("[role=switch][aria-checked=true]");
      await fits();
      await toggle.click();
      await p.waitForSelector("[role=switch][aria-checked=false]");
      await toggle.click();
      await p.waitForSelector("[role=switch][aria-checked=true]");
      await p.fill('[placeholder="/help"]', "/help");
      await click("Senden");
      await p.waitForSelector('pre:has-text("Simuliert")');
      await p.fill('[placeholder="/daily"]', "/daily");
      await click("Routine hinzufügen");
      await click("Aktiv");
      await fits();
      await click("Pausiert");
      await p.waitForSelector('button:text("Aktiv")');
      await p.click('[aria-label="Löschen"]');
      await p.waitForSelector('[aria-label="Löschen"]', { state: "detached" });
      await click("Trennen");
      await p.waitForSelector('pre:has-text("Getrennt")');
      assert.equal(await p.locator(".slot").count(), 0);
      await click("Beitreten");
      await p.waitForSelector("[role=switch][aria-checked=false]");
      await click("Trennen");
      await click("Routinen");
      await p.waitForSelector('h1:text-is("Routinen")');
      await fits();
      await click("Regeln");
      await p.waitForSelector('h1:text-is("Regeln")');
      await fits();
      await click("Konten");
      await click(name);
      await click("Entfernen");
      await click("Abbrechen");
      await click("Entfernen");
      await click("Konto löschen");
      await p.waitForSelector("article");
      assert.equal(await p.getByText(name, { exact: true }).count(), 0);
      assert.deepEqual(errors, []);
      await p.close();
    });
  }
  await t.test(
    "Terminal distinguishes identical messages and escapes incoming chat",
    async () => {
      const p = await b.newPage({ viewport: { width: 375, height: 800 } });
      const account = {
        id: 1,
        name: "Tester",
        online: false,
        server: "",
        tasks: [],
        logs: [
          "10:00:00  Alt",
          ...["app", "minecraft", "command"].map((source) => ({
            time: "10:01:00",
            source,
            message: "Verbunden",
          })),
        ],
      };
      await p.route("**/api", (route) =>
        route.fulfill({ json: { accounts: [account], live: false } }),
      );
      await p.goto(url);
      await p.getByText("Tester").click();
      assert.deepEqual(await p.locator(".origin").allTextContents(), [
        "Archiv",
        "Open AFK",
        "Minecraft",
        "Befehl",
      ]);
      assert.equal(
        await p
          .locator(".entry")
          .evaluateAll(
            (rows) => new Set(rows.map((r) => getComputedStyle(r).color)).size,
          ),
        4,
      );
      account.logs.unshift({
        time: "10:02:00",
        source: "minecraft",
        message: "<img src=x>",
      });
      await p.evaluate(() => api());
      assert.equal(await p.locator("pre img").count(), 0);
      assert.equal(
        await p.locator(".message").first().textContent(),
        "<img src=x>",
      );
      await p.close();
    },
  );
  await t.test("Gerätecode und Abbruch ohne Platzhalterkonto", async () => {
    const p = await b.newPage({ viewport: { width: 375, height: 800 } });
    p.setDefaultTimeout(3000);
    let pending = null;
    await p.route("**/api", (route) => {
      const op = route.request().postDataJSON()?.op;
      if (op === "add") pending = { id: 123, code: "TESTCODE" };
      if (op === "cancel") pending = null;
      return route.fulfill({ json: { accounts: [], live: true, pending } });
    });
    await p.goto(url);
    await p.getByText("Konto hinzufügen").click();
    await p.getByText("Gerätecode anfordern").click();
    await p.waitForSelector(".code");
    assert.equal(await p.locator("article").count(), 0);
    await p.getByText("Abbrechen").click();
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal(pending, null);
    await p.close();
  });
  await t.test("Persistence after restart", async () => {
    await stop();
    await start();
    const state = await (await fetch(url + "/api")).json();
    assert.equal(state.live, false);
    assert.equal(state.accounts.length, 6);
    assert.equal(state.accounts.at(-1).tasks.length, 0);
  });
});
test("Berlin schedule, pause and daily deduplication", () => {
  const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "schedule-"));
  try {
    require("node:child_process").execFileSync(
      process.execPath,
      [
        "-e",
        `
 const assert=require('node:assert/strict')
 const {tick,getAccounts}=require(${JSON.stringify(path.resolve("server.js"))})
 const [a,,b]=getAccounts()
 b.tasks[0].active=false
 for(const date of ['2026-01-02T17:00Z','2026-01-02T17:00Z','2026-07-02T16:00Z'])tick(new Date(date))
 assert.equal(a.logs.length,2)
 assert.equal(b.logs.length,0)
 `,
      ],
      { cwd: tmp, env: { ...process.env, LIVE: "0" } },
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("Live: cancel login and remove only one profile's token cache", async () => {
  const temp = fs.mkdtempSync(path.join(require("os").tmpdir(), "afk-delete-"));
  try {
    fs.copyFileSync("items.js", path.join(temp, "items.js"));
    fs.copyFileSync("server.js", path.join(temp, "server.js"));
    fs.writeFileSync(path.join(temp, "login.js"), "setInterval(()=>{},1000)");
    const d = path.join(temp, ".private");
    fs.mkdirSync(d);
    fs.writeFileSync(
      path.join(d, "live"),
      JSON.stringify(
        [1, 2].map((id) => ({ id, name: "Player" + id, logs: [], tasks: [] })),
      ),
    );
    const token = (id) =>
      path.join(
        d,
        require("crypto")
          .createHash("sha1")
          .update(String(id))
          .digest("hex")
          .slice(0, 6) + "_live-cache.json",
      );
    for (const id of [1, 2]) fs.writeFileSync(token(id), "{}");
    require("child_process").execFileSync(
      process.execPath,
      [
        "-e",
        `
 const assert=require('node:assert/strict')
 const {action,getAccounts,getPending,playerState}=require('./server.js')
 ;(async()=>{
 const slots=[]
 slots[36]={displayName:"Bread",count:12,nbt:{private:"hidden"}}
 const bot={inventory:{slots},quickBarSlot:0,getControlState:key=>key==="sneak"}
 assert.deepEqual(playerState(bot).slots[36],{id:"bread",name:"Bread",count:12,enchantments:[],glint:false})
 slots[36]=null
 assert.equal(playerState(bot).slots[36],null)
 await assert.rejects(action({op:"sneak",id:1,enabled:true}))
 await action({op:'add'})
 assert.equal(getAccounts().length,2)
 await action({op:'cancel',id:getPending().id})
 assert.equal(getPending(),null)
 await action({op:'remove',id:1})
 assert.deepEqual(getAccounts().map(a=>a.id),[2])
 })().catch(e=>{console.error(e);process.exit(1)})
 `,
      ],
      { cwd: temp, env: { ...process.env, LIVE: "1" }, timeout: 6000 },
    );
    assert.equal(fs.existsSync(token(1)), false);
    assert.equal(fs.existsSync(token(2)), true);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
test("Stored and regular enchantments, explicit glint override", () => {
  const { describe } = require("./items");
  const registry = { enchantments: { 4: { displayName: "Protection" } } };
  const item = {
    name: "enchanted_book",
    count: 1,
    componentMap: new Map([
      [
        "stored_enchantments",
        { data: { enchantments: [{ id: 4, level: 3 }] } },
      ],
    ]),
  };
  assert.deepEqual(describe(item, registry).enchantments, [
    { name: "Protection", level: 3 },
  ]);
  item.componentMap.set("enchantment_glint_override", { data: false });
  assert.equal(describe(item, registry).glint, false);
  assert.equal(
    describe({ name: "pickaxe", enchants: [{ name: "silk_touch", lvl: 1 }] })
      .enchantments[0].name,
    "Silk Touch",
  );
});
