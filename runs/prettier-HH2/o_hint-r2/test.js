import * as prettier from "../src/index.js";
import { printFlowEnumBody } from "../src/language-js/print/enum.js";

const format = (code) =>
  prettier.format(code, { parser: "flow" });

describe("printFlowEnumBody", () => {
  it("is exported as a function", () => {
    expect(typeof printFlowEnumBody).toBe("function");
  });

  it("prints `of string` for explicitly typed string enums", async () => {
    const out = await format(`enum E of string {A = "a", B = "b"}`);
    expect(out).toBe(`enum E of string {\n  A = "a",\n  B = "b",\n}\n`);
  });

  it("prints `of number` for explicitly typed number enums", async () => {
    const out = await format(`enum E of number {A = 1, B = 2}`);
    expect(out).toBe(`enum E of number {\n  A = 1,\n  B = 2,\n}\n`);
  });

  it("prints `of boolean` for explicitly typed boolean enums", async () => {
    const out = await format(`enum E of boolean {A = true, B = false}`);
    expect(out).toBe(`enum E of boolean {\n  A = true,\n  B = false,\n}\n`);
  });

  it("always prints `of symbol` for symbol enums", async () => {
    const out = await format(`enum E of symbol {A, B}`);
    expect(out).toBe(`enum E of symbol {\n  A,\n  B,\n}\n`);
  });

  it("does not print an `of` clause when the type is implicit", async () => {
    const out = await format(`enum E {A = "a", B = "b"}`);
    expect(out).toBe(`enum E {\n  A = "a",\n  B = "b",\n}\n`);
    expect(out).not.toContain(" of ");
  });

  it("does not print an `of` clause for implicit defaulted members", async () => {
    const out = await format(`enum E {A, B}`);
    expect(out).toBe(`enum E {\n  A,\n  B,\n}\n`);
  });

  it("prints unknown members (`...`) in the body", async () => {
    const out = await format(`enum E {A, B, ...}`);
    expect(out).toBe(`enum E {\n  A,\n  B,\n  ...\n}\n`);
  });

  it("works for declared enums with explicit type", async () => {
    const out = await format(`declare enum E of string {A = "a"}`);
    expect(out).toBe(`declare enum E of string {\n  A = "a",\n}\n`);
  });
});
