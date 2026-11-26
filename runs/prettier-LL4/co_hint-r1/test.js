import fs from "node:fs";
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

  const writeConfig = (width) => {
    fs.writeFileSync(
      editorconfigFile,
      `root = true\n\n[*]\nmax_line_length = ${width}\n`,
    );
  };

  beforeEach(() => {
    dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-")),
    );
    fs.mkdirSync(path.join(dir, ".git"));
    editorconfigFile = path.join(dir, ".editorconfig");
    targetFile = path.join(dir, "file.js");
    fs.writeFileSync(targetFile, "");
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("does not throw when the cache is empty and returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("returns cached result before clearing", async () => {
    writeConfig(60);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    writeConfig(100);
    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    // still the cached value
    expect(second).toMatchObject({ printWidth: 60 });
  });

  it("forces reload from disk after clearing the cache", async () => {
    writeConfig(60);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    writeConfig(100);
    clearEditorconfigCache();

    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(second).toMatchObject({ printWidth: 100 });
  });

  it("returns a new promise after clearing the cache", async () => {
    writeConfig(60);
    const p1 = loadEditorconfig(targetFile, { shouldCache: true });
    const p2 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p2).toBe(p1);
    await p1;

    clearEditorconfigCache();

    const p3 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p3).not.toBe(p1);
    await p3;
  });

  it("can be called repeatedly", async () => {
    writeConfig(70);
    await loadEditorconfig(targetFile, { shouldCache: true });
    clearEditorconfigCache();
    clearEditorconfigCache();
    const result = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(result).toMatchObject({ printWidth: 70 });
  });
});
