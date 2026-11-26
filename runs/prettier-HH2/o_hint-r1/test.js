import * as prettier from "../src/index.js";

const normalize = (text) => text.replace(/\s+/g, " ").trim();

const format = async (code, parser) =>
  normalize(await prettier.format(code, { parser }));

describe.each(["flow", "babel-flow"])("printFlowEnumBody (%s)", (parser) => {
  it("does not print an `of` clause for an enum without an explicit type", async () => {
    const result = await format("enum E {A, B}", parser);
    expect(result).toContain("enum E {");
    expect(result).not.toContain(" of ");
    expect(result).toContain("A,");
    expect(result).toContain("B,");
  });

  it("prints `of string` for an explicitly typed string enum", async () => {
    const result = await format('enum E of string {A = "a"}', parser);
    expect(result).toContain("enum E of string {");
    expect(result).toContain('A = "a"');
  });

  it("prints `of number` for an explicitly typed number enum", async () => {
    const result = await format("enum E of number {A = 1}", parser);
    expect(result).toContain("enum E of number {");
    expect(result).toContain("A = 1");
  });

  it("prints `of boolean` for an explicitly typed boolean enum", async () => {
    const result = await format("enum E of boolean {A = true}", parser);
    expect(result).toContain("enum E of boolean {");
    expect(result).toContain("A = true");
  });

  it("always prints `of symbol` for a symbol enum", async () => {
    const result = await format("enum E of symbol {A, B}", parser);
    expect(result).toContain("enum E of symbol {");
  });

  it("does not add a type for an implicit string enum", async () => {
    const result = await format('enum E {A = "a"}', parser);
    expect(result).toContain("enum E {");
    expect(result).not.toContain(" of ");
  });
});
