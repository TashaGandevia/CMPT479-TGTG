import * as prettier from "../src/index.js";
import { printFlowEnumBody } from "../src/language-js/print/enum.js";

const format = (code) =>
  prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("is exported as a function", () => {
    expect(typeof printFlowEnumBody).toBe("function");
  });

  it("does not print an `of` clause for an implicit-type string enum", async () => {
    const result = await format('enum E {A = "a", B = "b"}');
    expect(result).toBe('enum E {\n  A = "a",\n  B = "b",\n}\n');
  });

  it("does not print an `of` clause for a plain enum without members' types", async () => {
    const result = await format("enum E {A, B}");
    expect(result).toBe("enum E {\n  A,\n  B,\n}\n");
  });

  it("prints `of string` for an explicit string enum", async () => {
    const result = await format('enum E of string {A = "a"}');
    expect(result).toBe('enum E of string {\n  A = "a",\n}\n');
  });

  it("prints `of number` for an explicit number enum", async () => {
    const result = await format("enum E of number {A = 1, B = 2}");
    expect(result).toBe("enum E of number {\n  A = 1,\n  B = 2,\n}\n");
  });

  it("prints `of boolean` for an explicit boolean enum", async () => {
    const result = await format("enum E of boolean {A = true, B = false}");
    expect(result).toBe("enum E of boolean {\n  A = true,\n  B = false,\n}\n");
  });

  it("always prints `of symbol` for a symbol enum", async () => {
    const result = await format("enum E of symbol {A, B}");
    expect(result).toBe("enum E of symbol {\n  A,\n  B,\n}\n");
  });

  it("prints an empty body with an explicit type", async () => {
    const result = await format("enum E of string {}");
    expect(result).toBe("enum E of string {}\n");
  });

  it("prints an empty body without explicit type", async () => {
    const result = await format("enum E {}");
    expect(result).toBe("enum E {}\n");
  });

  it("prints unknown members marker", async () => {
    const result = await format("enum E {A, B, ...}");
    expect(result).toBe("enum E {\n  A,\n  B,\n  ...\n}\n");
  });

  it("works for exported enums", async () => {
    const result = await format("export enum E of number {A = 1}");
    expect(result).toBe("export enum E of number {\n  A = 1,\n}\n");
  });

  it("is idempotent", async () => {
    const once = await format("enum E of string {A = 'a'}");
    const twice = await format(once);
    expect(twice).toBe(once);
  });
});
