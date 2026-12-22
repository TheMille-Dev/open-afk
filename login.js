const { workerData, parentPort } = require("node:worker_threads");
const { Authflow, Titles } = require("prismarine-auth");
const auth = new Authflow(
  String(workerData),
  ".private",
  {
    authTitle: Titles.MinecraftNintendoSwitch,
    deviceType: "Nintendo",
    flow: "live",
  },
  (d) => parentPort.postMessage({ code: d.user_code }),
);
auth
  .getMinecraftJavaToken({ fetchProfile: true })
  .then(({ profile }) => {
    const { id, name, skins } = profile;
    parentPort.postMessage({
      uuid: id,
      name,
      skin: skins?.find((s) => s.state === "ACTIVE")?.url,
    });
  })
  .catch(() => parentPort.postMessage({ failed: true }));
