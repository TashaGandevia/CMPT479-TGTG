import * as prettier from "../src/index.js";

const fmt = (code) => prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("prints `of string` for explicitly typed string enums", async () => {
    const out = await fmt('enum E of string {A = "a", B = "b"}');
    expect(out).toContain("enum E of string {");
    expect(out).toContain('A = "a"');
    expect(out).toContain('B = "b"');
  });

  it("prints `of number` for explicitly typed number enums", async () => {
    const out = await fmt("enum E of number {A = 1, B = 2}");
    expect(out).toContain("enum E of number {");
    expect(out).toContain("A = 1");
  });

  it("prints `of boolean` for explicitly typed boolean enums", async () => {
    const out = await fmt("enum E of boolean {A = true, B = false}");
    expect(out).toContain("enum E of boolean {");
    expect(out).toContain("A = true");
  });

  it("always prints `of symbol` for symbol enums", async () => {
    const out = await fmt("enum E of symbol {A, B}");
    expect(out).toContain("enum E of symbol {");
    expect(out).toContain("A,");
    expect(out).toContain("B,");
  });

  it("omits the `of` clause for enums without an explicit type", async () => {
    const out = await fmt("enum E {A, B}");
    expect(out).not.toContain(" of ");
    expect(out).toMatch(/^enum E \{/);
    expect(out).toContain("A,");
    expect(out).toContain("B,");
  });

  it("omits the `of` clause for implicitly typed string enums", async () => {
    const out = await fmt('enum E {A = "a"}');
    expect(out).not.toContain(" of ");
    expect(out).toContain('A = "a"');
  });

  it("is idempotent for an explicit type", async () => {
    const once = await fmt('enum E of string {A = "a"}');
    const twice = await fmt(once);
    expect(twice).toBe(once);
  });

  it("handles empty enum bodies with an explicit type", async () => {
    const out = await fmt("enum E of string {}");
    expect(out).toContain("enum E of string {");
    expect(out).toContain("}");
  });

  it("handles unknown members (`...`)", async () => {
    const out = await fmt("enum E {A, B, ...}");
    expect(out).not.toContain(" of ");
    expect(out).toContain("...");
  });

  it("works with export and declare enums", async () => {
    const out = await fmt("export enum E of number {A = 1}");
    expect(out).toContain("export enum E of number {");
    const declared = await fmt("declare enum D of symbol {A}");
    expect(declared).toContain("declare enum D of symbol {");
  });
});
