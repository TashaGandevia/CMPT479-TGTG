import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  clearEditorconfigCache,
  loadEditorconfig,
} from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let dir;
  let file;
  let editorconfigFile;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-ec-"));
    file = path.join(dir, "foo.js");
    editorconfigFile = path.join(dir, ".editorconfig");
    await fs.writeFile(file, "");
    await fs.writeFile(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 60\n",
    );
    clearEditorconfigCache();
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when cache is empty", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("caches results until the cache is cleared", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    await fs.writeFile(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 100\n",
    );

    // Still cached
    const cached = await loadEditorconfig(file, { shouldCache: true });
    expect(cached).toMatchObject({ printWidth: 60 });

    clearEditorconfigCache();

    const reloaded = await loadEditorconfig(file, { shouldCache: true });
    expect(reloaded).toMatchObject({ printWidth: 100 });
  });

  it("makes loadEditorconfig return a fresh promise after clearing", async () => {
    const p1 = loadEditorconfig(file, { shouldCache: true });
    const p2 = loadEditorconfig(file, { shouldCache: true });
    expect(p2).toBe(p1);
    await p1;

    clearEditorconfigCache();

    const p3 = loadEditorconfig(file, { shouldCache: true });
    expect(p3).not.toBe(p1);
    await p3;
  });
});
