const fs = require("node:fs/promises");
const path = require("node:path");
const version = "26.3";
const cache = path.join(".private", "icons", version);
const loading = new Map();
const signature = Buffer.from("89504e470d0a1a0a", "hex");
function valid(png) {
  return (
    png.length > 24 &&
    png.length < 1048576 &&
    png.subarray(0, 8).equals(signature)
  );
}
async function load(id) {
  const file = path.join(cache, id + ".png");
  try {
    const png = await fs.readFile(file);
    if (valid(png)) return png;
  } catch {}
  const url =
    "https://assets.rendermite.dev/icons/" +
    version +
    "/items/minecraft/" +
    id +
    ".png";
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok || Number(response.headers.get("content-length")) > 1048576)
    return;
  const png = Buffer.from(await response.arrayBuffer());
  if (!valid(png)) return;
  await fs.mkdir(cache, { recursive: true });
  await fs.writeFile(file, png);
  return png;
}
function texture(id) {
  if (!/^[a-z0-9_]{1,90}$/.test(id)) return;
  if (!loading.has(id))
    loading.set(
      id,
      load(id).finally(() => loading.delete(id)),
    );
  return loading.get(id);
}
function describe(item, registry) {
  const id = item.name || item.displayName.toLowerCase().replaceAll(" ", "_");
  const component = (key) => item.componentMap?.get(key)?.data;
  const enchantments = [];
  let regular = component("enchantments");
  if (!regular) {
    try {
      regular = item.enchants;
    } catch {}
  }
  for (const source of [regular, component("stored_enchantments")]) {
    const list = source?.enchantments ?? source;
    if (!Array.isArray(list)) continue;
    for (const e of list) {
      const raw = e.name ?? e.id;
      const def =
        typeof raw === "number" ? registry?.enchantments?.[raw] : null;
      const name = String(def?.displayName ?? def?.name ?? raw ?? "Unknown")
        .replace(/^minecraft:/, "")
        .replaceAll("_", " ")
        .replace(/\b[a-z]/g, (c) => c.toUpperCase());
      enchantments.push({ name, level: Number(e.level ?? e.lvl ?? 1) });
    }
  }
  const glint =
    component("enchantment_glint_override") ??
    (enchantments.length > 0 ||
      [
        "enchanted_golden_apple",
        "enchanted_book",
        "nether_star",
        "end_crystal",
        "experience_bottle",
      ].includes(id));
  const data = {
    id,
    name: item.displayName || id,
    count: item.count,
    enchantments,
    glint,
  };
  if (item.maxDurability) {
    try {
      data.durability = [
        Math.max(0, item.maxDurability - (item.durabilityUsed || 0)),
        item.maxDurability,
      ];
    } catch {}
  }
  return data;
}
module.exports = { describe, texture };
