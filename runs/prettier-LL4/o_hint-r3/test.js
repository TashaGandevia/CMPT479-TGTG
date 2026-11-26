import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearEditorconfigCache } from "../src/config/editorconfig/index.js";
import { loadEditorconfig } from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let tmpDir;
  let editorconfigPath;
  let targetFile;

  const writeConfig = (width) => {
    fs.writeFileSync(
      editorconfigPath,
      `root = true\n\n[*]\nmax_line_length = ${width}\n`,
    );
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-"));
    fs.mkdirSync(path.join(tmpDir, ".git"));
    editorconfigPath = path.join(tmpDir, ".editorconfig");
    targetFile = path.join(tmpDir, "file.js");
    fs.writeFileSync(targetFile, "");
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when the cache is empty", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("can be called repeatedly", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    clearEditorconfigCache();
  });

  it("serves cached results until the cache is cleared", async () => {
    writeConfig(60);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    writeConfig(80);
    const cached = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(cached).toMatchObject({ printWidth: 60 });

    clearEditorconfigCache();

    const fresh = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(fresh).toMatchObject({ printWidth: 80 });
  });

  it("returns the same promise while cached and a new one after clearing", async () => {
    writeConfig(60);
    const p1 = loadEditorconfig(targetFile, { shouldCache: true });
    const p2 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p1).toBe(p2);
    await p1;

    clearEditorconfigCache();

    const p3 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p3).not.toBe(p1);
    await p3;
  });

  it("does not affect results when caching is disabled", async () => {
    writeConfig(60);
    const first = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(first).toMatchObject({ printWidth: 60 });

    writeConfig(80);
    clearEditorconfigCache();
    const second = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(second).toMatchObject({ printWidth: 80 });
  });
});
