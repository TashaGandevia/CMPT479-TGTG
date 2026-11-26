import * as prettier from "../src/index.js";

const format = (code) =>
  prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("omits the `of` clause when no explicit type is given", async () => {
    const output = await format("enum E {A, B}");
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
    expect(output).toContain("A,");
    expect(output).toContain("B,");
  });

  it("prints `of string` for explicit string enums", async () => {
    const output = await format('enum E of string {A = "a", B = "b"}');
    expect(output).toContain("enum E of string {");
    expect(output).toContain('A = "a",');
    expect(output).toContain('B = "b",');
  });

  it("prints `of number` for explicit number enums", async () => {
    const output = await format("enum E of number {A = 1, B = 2}");
    expect(output).toContain("enum E of number {");
    expect(output).toContain("A = 1,");
  });

  it("prints `of boolean` for explicit boolean enums", async () => {
    const output = await format("enum E of boolean {A = true, B = false}");
    expect(output).toContain("enum E of boolean {");
    expect(output).toContain("A = true,");
  });

  it("prints `of symbol` for symbol enums", async () => {
    const output = await format("enum E of symbol {A, B}");
    expect(output).toContain("enum E of symbol {");
    expect(output).toContain("A,");
  });

  it("does not print `of` for implicit string enums with initializers", async () => {
    const output = await format('enum E {A = "a"}');
    expect(output).not.toContain(" of ");
    expect(output).toContain('A = "a",');
  });

  it("prints unknown members marker", async () => {
    const output = await format("enum E {A, ...}");
    expect(output).toContain("enum E {");
    expect(output).toContain("...");
  });

  it("works for export and declare enums", async () => {
    const output = await format("export enum E of string {A = 'a'}");
    expect(output).toContain("export enum E of string {");
  });
});
