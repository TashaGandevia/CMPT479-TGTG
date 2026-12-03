import * as prettier from "../src/index.js";
import { printFlowEnumBody } from "../src/language-js/print/enum.js";

const format = (code, parser = "flow") => prettier.format(code, { parser });

describe("printFlowEnumBody", () => {
  it("is exported as a function", () => {
    expect(typeof printFlowEnumBody).toBe("function");
  });

  it("prints explicit string type", async () => {
    const out = await format('enum E of string {A = "a", B = "b"}');
    expect(out).toContain("enum E of string {");
    expect(out).toContain('A = "a"');
  });

  it("prints explicit number type", async () => {
    const out = await format("enum E of number {A = 1, B = 2}");
    expect(out).toContain("enum E of number {");
  });

  it("prints explicit boolean type", async () => {
    const out = await format("enum E of boolean {A = true, B = false}");
    expect(out).toContain("enum E of boolean {");
  });

  it("always prints symbol type for symbol body", async () => {
    const out = await format("enum E of symbol {A, B}");
    expect(out).toContain("enum E of symbol {");
  });

  it("omits the `of` clause when there is no explicit type", async () => {
    const out = await format("enum E {A, B}");
    expect(out).toContain("enum E {");
    expect(out).not.toContain(" of ");
  });

  it("omits the `of` clause for implicit string enums with initializers", async () => {
    const out = await format('enum E {A = "a", B = "b"}');
    expect(out).toContain("enum E {");
    expect(out).not.toContain(" of ");
  });

  it("prints members of the body", async () => {
    const out = await format("enum E of symbol {Foo, Bar}");
    expect(out).toContain("Foo");
    expect(out).toContain("Bar");
  });
});
