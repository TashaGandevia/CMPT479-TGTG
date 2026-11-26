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
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-"));
    // Marks the project root so the search does not go beyond the temp dir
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

  it("does not throw and returns undefined", () => {
    expect(() => clearEditorconfigCache()).not.toThrow();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("can be called repeatedly on an empty cache", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    clearEditorconfigCache();
  });

  it("serves a cached result until the cache is cleared", async () => {
    writeConfig(100);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 100 });

    // Change the file on disk; cached result should still be returned
    writeConfig(60);
    const cached = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(cached).toMatchObject({ printWidth: 100 });

    // After clearing, the new content must be read
    clearEditorconfigCache();
    const fresh = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(fresh).toMatchObject({ printWidth: 60 });
  });

  it("makes the next load return a new promise", async () => {
    writeConfig(90);
    const p1 = loadEditorconfig(targetFile, { shouldCache: true });
    const p2 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p2).toBe(p1);
    await p1;

    clearEditorconfigCache();
    const p3 = loadEditorconfig(targetFile, { shouldCache: true });
    expect(p3).not.toBe(p1);
    await p3;
  });

  it("does not use the cache when shouldCache is false regardless of clearing", async () => {
    writeConfig(100);
    await loadEditorconfig(targetFile, { shouldCache: false });
    writeConfig(70);
    const result = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(result).toMatchObject({ printWidth: 70 });
  });
});
