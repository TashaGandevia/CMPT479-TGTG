import path from "node:path";
import { fileURLToPath } from "node:url";
import { clearCache, loadPlugin } from "../src/main/plugins/load-plugin.js";

// clearCache only touches the module-level cache, so we watch it through
// loadPlugin: a cached load hands back the same promise, a fresh load doesn't.
const pluginPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "fixtures/dummy-plugin.js",
);

describe("clearCache", () => {
  // Start every test with an empty cache so earlier loads can't leak in.
  beforeEach(() => {
    clearCache();
  });

  test("loadPlugin reuses the cached load for the same plugin", async () => {
    const first = loadPlugin(pluginPath);
    const second = loadPlugin(pluginPath);
    expect(second).toBe(first);
    await first;
  });

  test("after clearCache, loadPlugin loads the plugin again", async () => {
    const first = loadPlugin(pluginPath);
    await first;

    clearCache();
    const second = loadPlugin(pluginPath);

    expect(second).not.toBe(first);
    expect(await second).toEqual(await first);
  });
});
