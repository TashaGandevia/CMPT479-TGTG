import fs from "node:fs/promises";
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

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    // mark project root so lookup stops here
    await fs.mkdir(path.join(dir, ".git"));
    editorconfigFile = path.join(dir, ".editorconfig");
    file = path.join(dir, "foo.js");
    await fs.writeFile(file, "");
    await fs.writeFile(
      editorconfigFile,
      "root = true\n[*]\nindent_style = space\nindent_size = 2\n",
    );
    clearEditorconfigCache();
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("does not throw and returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("caches results until the cache is cleared", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first.tabWidth).toBe(2);

    await fs.writeFile(
      editorconfigFile,
      "root = true\n[*]\nindent_style = space\nindent_size = 4\n",
    );

    // still cached
    const cached = await loadEditorconfig(file, { shouldCache: true });
    expect(cached.tabWidth).toBe(2);

    clearEditorconfigCache();

    const fresh = await loadEditorconfig(file, { shouldCache: true });
    expect(fresh.tabWidth).toBe(4);
  });

  it("can be called repeatedly and cache works again afterwards", async () => {
    await loadEditorconfig(file, { shouldCache: true });
    clearEditorconfigCache();
    clearEditorconfigCache();

    const a = await loadEditorconfig(file, { shouldCache: true });
    expect(a.tabWidth).toBe(2);

    await fs.writeFile(
      editorconfigFile,
      "root = true\n[*]\nindent_style = space\nindent_size = 8\n",
    );
    const b = await loadEditorconfig(file, { shouldCache: true });
    expect(b.tabWidth).toBe(2);
  });
});
