import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (expression, text) => ({
  type: "Program",
  body: [
    {
      type: "ExpressionStatement",
      expression,
      range: [0, text.length],
    },
  ],
  comments: [],
  range: [0, text.length],
});

const options = (text) => ({ text, parser: "espree" });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when Literal raw matches source text", () => {
    const text = "1";
    const ast = createAst(
      { type: "Literal", value: 1, raw: "1", range: [0, 1] },
      text,
    );
    expect(() => postprocess(ast, options(text))).not.toThrow();
  });

  it("throws when Literal raw does not match source text", () => {
    const text = "1";
    const ast = createAst(
      { type: "Literal", value: 2, raw: "2", range: [0, 1] },
      text,
    );
    expect(() => postprocess(ast, options(text))).toThrow();
  });

  it("does not throw for StringLiteral with matching extra.raw", () => {
    const text = '"a"';
    const ast = createAst(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: '"a"' },
        range: [0, 3],
      },
      text,
    );
    expect(() => postprocess(ast, options(text))).not.toThrow();
  });

  it("throws for StringLiteral with mismatching extra.raw", () => {
    const text = '"a"';
    const ast = createAst(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: "'a'" },
        range: [0, 3],
      },
      text,
    );
    expect(() => postprocess(ast, options(text))).toThrow();
  });

  it("does not check nodes that have no raw", () => {
    const text = "foo";
    const ast = createAst(
      { type: "Identifier", name: "bar", raw: "wrong", range: [0, 3] },
      text,
    );
    expect(() => postprocess(ast, options(text))).not.toThrow();
  });
});
