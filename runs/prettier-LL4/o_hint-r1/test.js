import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  clearEditorconfigCache,
  loadEditorconfig,
} from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let dir;
  let editorconfigFile;
  let targetFile;

  const writeConfig = (width) =>
    fs.writeFile(
      editorconfigFile,
      `root = true\n\n[*]\nmax_line_length = ${width}\n`,
    );

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    editorconfigFile = path.join(dir, ".editorconfig");
    targetFile = path.join(dir, "file.js");
    await fs.writeFile(targetFile, "");
    clearEditorconfigCache();
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when called on empty cache", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("can be called repeatedly", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("makes cached loads return the same result before clearing", async () => {
    await writeConfig(80);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first.printWidth).toBe(80);

    await writeConfig(100);
    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    // still cached
    expect(second.printWidth).toBe(80);
  });

  it("forces the config to be reloaded after clearing the cache", async () => {
    await writeConfig(80);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first.printWidth).toBe(80);

    await writeConfig(100);
    clearEditorconfigCache();

    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(second.printWidth).toBe(100);
  });

  it("does not return the same cached promise after clearing", async () => {
    await writeConfig(80);
    const p1 = loadEditorconfig(targetFile, { shouldCache: true });
    const p1again = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p1again).toBe(p1);
    await p1;

    clearEditorconfigCache();

    const p2 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p2).not.toBe(p1);
    await p2;
  });
});
