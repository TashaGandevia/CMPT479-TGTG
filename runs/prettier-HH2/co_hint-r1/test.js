import * as prettier from "../src/index.js";
import { printFlowEnumBody } from "../src/language-js/print/enum.js";

const format = (code, parser = "flow") =>
  prettier.format(code, { parser });

describe("printFlowEnumBody", () => {
  it("is exported as a function", () => {
    expect(typeof printFlowEnumBody).toBe("function");
  });

  it("does not print an `of` clause when there is no explicit type", async () => {
    const output = await format("enum E {\n  A,\n  B,\n}\n");
    expect(output).toBe("enum E {\n  A,\n  B,\n}\n");
    expect(output).not.toContain(" of ");
  });

  it("prints `of string` for an explicit string enum", async () => {
    const output = await format('enum E of string {\n  A = "a",\n}\n');
    expect(output).toBe('enum E of string {\n  A = "a",\n}\n');
  });

  it("prints `of number` for an explicit number enum", async () => {
    const output = await format("enum E of number {\n  A = 1,\n  B = 2,\n}\n");
    expect(output).toBe("enum E of number {\n  A = 1,\n  B = 2,\n}\n");
  });

  it("prints `of boolean` for an explicit boolean enum", async () => {
    const output = await format("enum E of boolean {\n  A = true,\n}\n");
    expect(output).toBe("enum E of boolean {\n  A = true,\n}\n");
  });

  it("always prints `of symbol` for symbol enums", async () => {
    const output = await format("enum E of symbol {\n  A,\n  B,\n}\n");
    expect(output).toBe("enum E of symbol {\n  A,\n  B,\n}\n");
  });

  it("does not add `of` to implicitly typed string enums", async () => {
    const output = await format('enum E {\n  A = "a",\n}\n');
    expect(output).toBe('enum E {\n  A = "a",\n}\n');
  });

  it("is idempotent for formatted output", async () => {
    const once = await format("enum E of string {\n  A = 'a',\n  B = 'b',\n}\n");
    const twice = await format(once);
    expect(twice).toBe(once);
  });
});
