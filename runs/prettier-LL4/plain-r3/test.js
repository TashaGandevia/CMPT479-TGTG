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

  const writeConfig = (width) =>
    fs.writeFile(
      editorconfigFile,
      `root = true\n\n[*]\nmax_line_length = ${width}\n`,
    );

  beforeEach(async () => {
    clearEditorconfigCache();
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "prettier-editorconfig-"));
    await fs.mkdir(path.join(dir, ".git"));
    file = path.join(dir, "foo.js");
    editorconfigFile = path.join(dir, ".editorconfig");
    await fs.writeFile(file, "");
    await writeConfig(100);
  });

  afterEach(async () => {
    clearEditorconfigCache();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("is a function that can be called on an empty cache", () => {
    expect(typeof clearEditorconfigCache).toBe("function");
    expect(() => clearEditorconfigCache()).not.toThrow();
    expect(() => clearEditorconfigCache()).not.toThrow();
  });

  it("returns undefined", () => {
    expect(clearEditorconfigCache()).toBeUndefined();
  });

  it("keeps stale results cached when not cleared", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 100 });

    await writeConfig(60);

    const second = await loadEditorconfig(file, { shouldCache: true });
    expect(second).toMatchObject({ printWidth: 100 });
  });

  it("drops cached results so changes are picked up afterwards", async () => {
    const first = await loadEditorconfig(file, { shouldCache: true });
    expect(first).toMatchObject({ printWidth: 100 });

    await writeConfig(60);
    clearEditorconfigCache();

    const second = await loadEditorconfig(file, { shouldCache: true });
    expect(second).toMatchObject({ printWidth: 60 });
  });
});
