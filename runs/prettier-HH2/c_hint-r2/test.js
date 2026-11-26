import * as prettier from "../src/index.js";

const format = (code, parser = "flow") =>
  prettier.format(code, { parser });

describe("printFlowEnumBody", () => {
  it("prints no `of` clause for an enum without explicit type", async () => {
    const output = await format(`enum E {\n  A,\n  B,\n}\n`);
    expect(output).toBe(`enum E {\n  A,\n  B,\n}\n`);
    expect(output).not.toContain(" of ");
  });

  it("prints `of string` for an explicit string enum", async () => {
    const output = await format(`enum E of string {\n  A = "a",\n  B = "b",\n}\n`);
    expect(output).toContain("enum E of string {");
    expect(output).toContain(`A = "a",`);
    expect(output).toContain(`B = "b",`);
  });

  it("prints `of number` for an explicit number enum", async () => {
    const output = await format(`enum E of number {\n  A = 1,\n  B = 2,\n}\n`);
    expect(output).toContain("enum E of number {");
    expect(output).toContain("A = 1,");
  });

  it("prints `of boolean` for an explicit boolean enum", async () => {
    const output = await format(`enum E of boolean {\n  A = true,\n  B = false,\n}\n`);
    expect(output).toContain("enum E of boolean {");
    expect(output).toContain("A = true,");
  });

  it("always prints `of symbol` for a symbol enum", async () => {
    const output = await format(`enum E of symbol {\n  A,\n  B,\n}\n`);
    expect(output).toContain("enum E of symbol {");
    expect(output).toContain("A,");
    expect(output).toContain("B,");
  });

  it("keeps the explicit type on export default enums", async () => {
    const output = await format(`export default enum E of string {\n  A = "a",\n}\n`);
    expect(output).toContain("export default enum E of string {");
  });

  it("does not add an `of` clause for implicit string enums with initializers", async () => {
    const output = await format(`enum E {\n  A = "a",\n  B = "b",\n}\n`);
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
  });
});
