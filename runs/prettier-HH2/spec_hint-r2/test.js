import * as prettier from "../src/index.js";

const format = (code) =>
  prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("prints `of string` for an enum with an explicit string type", async () => {
    const output = await format(`enum E of string {\n  A = "a",\n  B = "b",\n}\n`);
    expect(output).toContain("enum E of string {");
    expect(output).toContain('A = "a",');
    expect(output).toContain('B = "b",');
  });

  it("prints `of number` for an enum with an explicit number type", async () => {
    const output = await format(`enum E of number {\n  A = 1,\n  B = 2,\n}\n`);
    expect(output).toContain("enum E of number {");
    expect(output).toContain("A = 1,");
  });

  it("prints `of boolean` for an enum with an explicit boolean type", async () => {
    const output = await format(
      `enum E of boolean {\n  A = true,\n  B = false,\n}\n`,
    );
    expect(output).toContain("enum E of boolean {");
  });

  it("prints `of symbol` for symbol enums", async () => {
    const output = await format(`enum E of symbol {\n  A,\n  B,\n}\n`);
    expect(output).toContain("enum E of symbol {");
    expect(output).toContain("A,");
    expect(output).toContain("B,");
  });

  it("does not print an `of` clause when the type is implicit", async () => {
    const output = await format(`enum E {\n  A,\n  B,\n}\n`);
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
  });

  it("does not print an `of` clause for implicit string enums with initializers", async () => {
    const output = await format(`enum E {\n  A = "a",\n  B = "b",\n}\n`);
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
  });
});
