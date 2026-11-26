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

  const writeConfig = (maxLineLength) =>
    fs.writeFile(
      editorconfigFile,
      `root = true\n\n[*]\nmax_line_length = ${maxLineLength}\n`,
    );

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    await fs.mkdir(path.join(dir, ".git"));
    editorconfigFile = path.join(dir, ".editorconfig");
    targetFile = path.join(dir, "file.js");
    clearEditorconfigCache();
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("does not throw when called with empty caches", () => {
    expect(() => clearEditorconfigCache()).not.toThrow();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("can be called repeatedly", () => {
    expect(() => {
      clearEditorconfigCache();
      clearEditorconfigCache();
    }).not.toThrow();
  });

  it("makes cached results be reloaded from disk", async () => {
    await writeConfig(80);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 80 });

    // Change the file on disk; cached result should still be returned.
    await writeConfig(100);
    const cached = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(cached).toMatchObject({ printWidth: 80 });

    // After clearing, the new value should be read.
    clearEditorconfigCache();
    const reloaded = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(reloaded).toMatchObject({ printWidth: 100 });
  });

  it("does not affect results when caching is disabled", async () => {
    await writeConfig(80);
    const first = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(first).toMatchObject({ printWidth: 80 });

    await writeConfig(120);
    clearEditorconfigCache();
    const second = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(second).toMatchObject({ printWidth: 120 });
  });
});
