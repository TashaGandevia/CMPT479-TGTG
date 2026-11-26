import * as prettier from "../src/index.js";

const format = (code) =>
  prettier.format(code, { parser: "flow", semi: true });

const collapse = (s) => s.replace(/\s+/g, " ").trim();

describe("printFlowEnumBody", () => {
  it("prints `of symbol` for symbol enums", async () => {
    const out = await format("enum E of symbol {A, B}");
    expect(collapse(out)).toMatch(/^enum E of symbol \{/);
    expect(out).toContain("A,");
    expect(out).toContain("B,");
  });

  it("prints `of string` for explicit string enums", async () => {
    const out = await format('enum E of string {A = "a", B = "b"}');
    expect(collapse(out)).toMatch(/^enum E of string \{/);
    expect(out).toContain('A = "a"');
  });

  it("prints `of number` for explicit number enums", async () => {
    const out = await format("enum E of number {A = 1, B = 2}");
    expect(collapse(out)).toMatch(/^enum E of number \{/);
    expect(out).toContain("A = 1");
  });

  it("prints `of boolean` for explicit boolean enums", async () => {
    const out = await format("enum E of boolean {A = true, B = false}");
    expect(collapse(out)).toMatch(/^enum E of boolean \{/);
    expect(out).toContain("A = true");
  });

  it("does not print `of` for enums without explicit type", async () => {
    const out = await format('enum E {A = "a", B = "b"}');
    expect(collapse(out)).toMatch(/^enum E \{/);
    expect(out).not.toContain(" of ");
  });

  it("does not print `of` for implicit-type number enums", async () => {
    const out = await format("enum E {A = 1, B = 2}");
    expect(collapse(out)).toMatch(/^enum E \{/);
    expect(out).not.toContain(" of ");
  });

  it("prints the members through printObject", async () => {
    const out = await format("enum E of string {A = 'a'}");
    expect(out).toContain("{");
    expect(out).toContain("}");
    expect(out).toContain('A = "a"');
  });
});
