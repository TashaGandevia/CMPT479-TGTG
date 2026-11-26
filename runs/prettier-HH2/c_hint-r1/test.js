import { format } from "../src/index.js";

const fmt = async (code) =>
  (await format(code, { parser: "flow" })).replace(/\s+/g, " ").trim();

describe("printFlowEnumBody", () => {
  it("omits the `of` type for implicit enum types", async () => {
    const out = await fmt("enum E {A, B}");
    expect(out).toMatch(/^enum E \{/);
    expect(out).not.toContain(" of ");
    expect(out).toContain("A,");
    expect(out).toContain("B,");
  });

  it("prints `of string` for explicit string enums", async () => {
    const out = await fmt('enum E of string {A = "a", B = "b"}');
    expect(out).toMatch(/^enum E of string \{/);
    expect(out).toContain('A = "a"');
    expect(out).toContain('B = "b"');
  });

  it("prints `of number` for explicit number enums", async () => {
    const out = await fmt("enum E of number {A = 1, B = 2}");
    expect(out).toMatch(/^enum E of number \{/);
    expect(out).toContain("A = 1");
  });

  it("prints `of boolean` for explicit boolean enums", async () => {
    const out = await fmt("enum E of boolean {A = true, B = false}");
    expect(out).toMatch(/^enum E of boolean \{/);
    expect(out).toContain("A = true");
  });

  it("always prints `of symbol` for symbol enums", async () => {
    const out = await fmt("enum E of symbol {A, B}");
    expect(out).toMatch(/^enum E of symbol \{/);
    expect(out).toContain("A,");
  });

  it("prints unknown members", async () => {
    const out = await fmt("enum E {A, B, ...}");
    expect(out).toMatch(/^enum E \{/);
    expect(out).toContain("...");
  });
});
