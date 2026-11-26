import * as prettier from "../src/index.js";
import { printFlowEnumBody } from "../src/language-js/print/enum.js";

const format = (code) =>
  prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("is exported as a function", () => {
    expect(typeof printFlowEnumBody).toBe("function");
  });

  it("does not print an explicit type for implicit enum bodies", async () => {
    const output = await format("enum E {A, B}");
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
    expect(output).toContain("A,");
    expect(output).toContain("B,");
  });

  it("does not print an explicit type for implicit string-valued bodies", async () => {
    const output = await format('enum E {A = "a", B = "b"}');
    expect(output).toContain("enum E {");
    expect(output).not.toContain(" of ");
  });

  it("prints `of string` for explicit string enums", async () => {
    const output = await format('enum E of string {A = "a"}');
    expect(output).toContain("enum E of string {");
    expect(output).toContain('A = "a"');
  });

  it("prints `of number` for explicit number enums", async () => {
    const output = await format("enum E of number {A = 1, B = 2}");
    expect(output).toContain("enum E of number {");
    expect(output).toContain("A = 1");
    expect(output).toContain("B = 2");
  });

  it("prints `of boolean` for explicit boolean enums", async () => {
    const output = await format("enum E of boolean {A = true, B = false}");
    expect(output).toContain("enum E of boolean {");
    expect(output).toContain("A = true");
    expect(output).toContain("B = false");
  });

  it("prints `of symbol` for symbol enums", async () => {
    const output = await format("enum E of symbol {A, B}");
    expect(output).toContain("enum E of symbol {");
  });

  it("prints the type in lowercase", async () => {
    const output = await format("enum E of number {A = 1}");
    expect(output).not.toContain("of Number");
    expect(output).not.toContain("of NUMBER");
  });

  it("works for exported enums", async () => {
    const output = await format('export enum E of string {A = "a"}');
    expect(output).toContain("export enum E of string {");
  });
});
