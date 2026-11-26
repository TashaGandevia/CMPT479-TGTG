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
    dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "prettier-editorconfig-")),
    );
    fs.mkdirSync(path.join(dir, ".git"));
    file = path.join(dir, "foo.js");
    editorconfigFile = path.join(dir, ".editorconfig");
    fs.writeFileSync(file, "");
    clearEditorconfigCache();
  });

  afterEach(() => {
    clearEditorconfigCache();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("does not throw and returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("makes cached configs be reloaded from disk", async () => {
    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = tab\n",
    );

    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first.useTabs).toBe(true);

    fs.writeFileSync(
      editorconfigFile,
      "root = true\n\n[*]\nindent_style = space\nindent_size = 2\n",
    );

    // Still cached
    const cached = await loadEditorconfig(file, { shouldCache: true });
    expect(cached.useTabs).toBe(true);

    clearEditorconfigCache();

    const reloaded = await loadEditorconfig(file, { shouldCache: true });
    expect(reloaded.useTabs).toBe(false);
    expect(reloaded.tabWidth).toBe(2);
  });
});
