import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { clearEditorconfigCache, loadEditorconfig } from "../src/config/editorconfig/index.js";

describe("clearEditorconfigCache", () => {
  let dir;
  let file;
  let editorconfigFile;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-"));
    file = path.join(dir, "foo.js");
    editorconfigFile = path.join(dir, ".editorconfig");
    fs.writeFileSync(file, "");
    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = tab\n",
    );
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("does not throw when called with an empty cache repeatedly", () => {
    expect(() => {
      clearEditorconfigCache();
      clearEditorconfigCache();
    }).not.toThrow();
  });

  it("caches results until the cache is cleared", async () => {
    const first = loadEditorconfig(file, { shouldCache: true });
    const second = loadEditorconfig(file, { shouldCache: true });
    expect(second).toBe(first);

    clearEditorconfigCache();

    const third = loadEditorconfig(file, { shouldCache: true });
    expect(third).not.toBe(first);

    await Promise.all([first, third]);
  });

  it("reloads changed configuration after clearing the cache", async () => {
    const before = await loadEditorconfig(file, { shouldCache: true });
    expect(before).toMatchObject({ useTabs: true });

    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = space\n",
    );

    // Still cached
    const cached = await loadEditorconfig(file, { shouldCache: true });
    expect(cached).toMatchObject({ useTabs: true });

    clearEditorconfigCache();

    const after = await loadEditorconfig(file, { shouldCache: true });
    expect(after).toMatchObject({ useTabs: false });
  });
});
