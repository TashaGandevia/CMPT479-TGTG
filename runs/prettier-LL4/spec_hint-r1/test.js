import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  clearEditorconfigCache,
  loadEditorconfig,
} from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let tmpDir;
  let editorconfigPath;
  let filePath;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    // Mark the temp dir as project root so the lookup stops here
    await fs.mkdir(path.join(tmpDir, ".git"));
    editorconfigPath = path.join(tmpDir, ".editorconfig");
    filePath = path.join(tmpDir, "foo.js");
    await fs.writeFile(filePath, "");
    clearEditorconfigCache();
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when caches are empty", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("can be called repeatedly", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("makes cached editorconfig results be reloaded", async () => {
    await fs.writeFile(editorconfigPath, "[*]\nindent_style = tab\n");

    const first = await loadEditorconfig(filePath, { shouldCache: true });
    expect(first.useTabs).toBe(true);

    // Change the file on disk; cached result should remain stale
    await fs.writeFile(editorconfigPath, "[*]\nindent_style = space\n");

    const cached = await loadEditorconfig(filePath, { shouldCache: true });
    expect(cached.useTabs).toBe(true);

    clearEditorconfigCache();

    const reloaded = await loadEditorconfig(filePath, { shouldCache: true });
    expect(reloaded.useTabs).toBe(false);
  });

  it("causes a new promise to be created for the same file", async () => {
    await fs.writeFile(editorconfigPath, "[*]\nindent_style = tab\n");

    const p1 = loadEditorconfig(filePath, { shouldCache: true });
    const p2 = loadEditorconfig(filePath, { shouldCache: true });
    expect(p2).toBe(p1);
    await p1;

    clearEditorconfigCache();

    const p3 = loadEditorconfig(filePath, { shouldCache: true });
    expect(p3).not.toBe(p1);
    await p3;
  });
});
