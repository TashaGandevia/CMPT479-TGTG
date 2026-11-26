import fs from "node:fs";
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

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-"));
    fs.mkdirSync(path.join(dir, ".git"));
    file = path.join(dir, "foo.js");
    editorconfigFile = path.join(dir, ".editorconfig");
    fs.writeFileSync(file, "");
    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 60\n",
    );
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("does not throw and returns undefined when caches are empty", () => {
    expect(() => clearEditorconfigCache()).not.toThrow();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("can be called multiple times in a row", () => {
    clearEditorconfigCache();
    clearEditorconfigCache();
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("returns cached results before clearing", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 100\n",
    );

    const second = await loadEditorconfig(file, { shouldCache: true });
    expect(second).toMatchObject({ printWidth: 60 });
  });

  it("forces the editorconfig to be reloaded after clearing", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 60 });

    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 100\n",
    );

    // Still cached
    expect(await loadEditorconfig(file, { shouldCache: true })).toMatchObject({
      printWidth: 60,
    });

    clearEditorconfigCache();

    const third = await loadEditorconfig(file, { shouldCache: true });
    expect(third).toMatchObject({ printWidth: 100 });
  });

  it("does not affect results when caching is disabled", async () => {
    const first = await loadEditorconfig(file, { shouldCache: false });
    expect(first).toMatchObject({ printWidth: 60 });

    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nmax_line_length = 80\n",
    );

    clearEditorconfigCache();

    const second = await loadEditorconfig(file, { shouldCache: false });
    expect(second).toMatchObject({ printWidth: 80 });
  });
});
