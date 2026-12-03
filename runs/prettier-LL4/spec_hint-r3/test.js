import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearEditorconfigCache } from "../src/config/editorconfig/index.js";
import { loadEditorconfig } from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let dir;
  let file;
  let editorconfigPath;

  const writeConfig = (width) => {
    fs.writeFileSync(
      editorconfigPath,
      `root = true\n\n[*]\nmax_line_length = ${width}\n`,
    );
  };

  beforeEach(() => {
    dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-")),
    );
    fs.mkdirSync(path.join(dir, ".git"));
    file = path.join(dir, "foo.js");
    fs.writeFileSync(file, "");
    editorconfigPath = path.join(dir, ".editorconfig");
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("does not throw when called repeatedly on an empty cache", () => {
    expect(() => {
      clearEditorconfigCache();
      clearEditorconfigCache();
    }).not.toThrow();
  });

  it("serves cached results until the cache is cleared", async () => {
    writeConfig(100);
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first.printWidth).toBe(100);

    // Change the file on disk; cached value should still be returned
    writeConfig(60);
    const cached = await loadEditorconfig(file, { shouldCache: true });
    expect(cached.printWidth).toBe(100);

    clearEditorconfigCache();

    const refreshed = await loadEditorconfig(file, { shouldCache: true });
    expect(refreshed.printWidth).toBe(60);
  });

  it("returns a fresh promise after clearing the cache", async () => {
    writeConfig(80);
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
