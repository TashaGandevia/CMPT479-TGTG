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

  const writeConfig = (indentSize) => {
    fs.writeFileSync(
      editorconfigFile,
      `root = true\n\n[*]\nindent_style = space\nindent_size = ${indentSize}\n`,
    );
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-"));
    editorconfigFile = path.join(dir, ".editorconfig");
    targetFile = path.join(dir, "file.js");
    fs.writeFileSync(targetFile, "");
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("returns undefined and does not throw when the cache is empty", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("caches results when shouldCache is true", async () => {
    writeConfig(2);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ tabWidth: 2 });

    writeConfig(4);
    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    // stale cached value
    expect(second).toMatchObject({ tabWidth: 2 });
  });

  it("drops cached results so the file is re-read after clearing", async () => {
    writeConfig(2);
    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ tabWidth: 2 });

    writeConfig(4);
    const stale = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(stale).toMatchObject({ tabWidth: 2 });

    clearEditorconfigCache();

    const fresh = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(fresh).toMatchObject({ tabWidth: 4 });
  });

  it("can be called multiple times and caching still works afterwards", async () => {
    writeConfig(2);
    clearEditorconfigCache();
    clearEditorconfigCache();

    const first = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(first).toMatchObject({ tabWidth: 2 });

    writeConfig(8);
    const second = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(second).toMatchObject({ tabWidth: 2 });

    clearEditorconfigCache();
    const third = await loadEditorconfig(targetFile, { shouldCache: true });
    expect(third).toMatchObject({ tabWidth: 8 });
  });
});
