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

  beforeEach(async () => {
    clearEditorconfigCache();
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    editorconfigFile = path.join(dir, ".editorconfig");
    targetFile = path.join(dir, "file.js");
    await fs.writeFile(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = tab\n",
    );
    await fs.writeFile(targetFile, "");
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when the cache is empty", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("can be called repeatedly", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("makes cached results be reloaded from disk", async () => {
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ useTabs: true });

    await fs.writeFile(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = space\nindent_size = 4\n",
    );

    // Still cached: old result is returned
    const cached = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(cached).toEqual(first);

    clearEditorconfigCache();

    const reloaded = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(reloaded).toMatchObject({ useTabs: false, tabWidth: 4 });
    expect(reloaded).not.toEqual(first);
  });

  it("does not return stale results without caching after clearing", async () => {
    await loadEditorconfig(targetFile, { shouldCache: true });
    clearEditorconfigCache();

    await fs.writeFile(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = space\nindent_size = 2\n",
    );

    const result = await loadEditorconfig(targetFile, { shouldCache: false });
    expect(result).toMatchObject({ useTabs: false, tabWidth: 2 });
  });
});
