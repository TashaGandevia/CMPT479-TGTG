import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

function buildAst(expression, text) {
  return {
    type: "File",
    start: 0,
    end: text.length,
    range: [0, text.length],
    comments: [],
    program: {
      type: "Program",
      start: 0,
      end: text.length,
      range: [0, text.length],
      sourceType: "module",
      body: [
        {
          type: "ExpressionStatement",
          start: 0,
          end: text.length,
          range: [0, text.length],
          expression,
        },
      ],
      comments: [],
    },
    errors: [],
  };
}

function run(expression, text) {
  const ast = buildAst(expression, text);
  return postprocess(ast, { parser: "acorn", text });
}

describe("assertRaw (via postprocess)", () => {
  it("does not throw for nodes without raw (Identifier)", () => {
    const text = "foo";
    expect(() =>
      run(
        { type: "Identifier", name: "foo", start: 0, end: 3, range: [0, 3] },
        text,
      ),
    ).not.toThrow();
  });

  it("does not throw when Literal raw matches the source text", () => {
    const text = "123";
    expect(() =>
      run(
        { type: "Literal", value: 123, raw: "123", start: 0, end: 3, range: [0, 3] },
        text,
      ),
    ).not.toThrow();
  });

  it("throws when Literal raw does not match the source text", () => {
    const text = "123";
    expect(() =>
      run(
        { type: "Literal", value: 124, raw: "124", start: 0, end: 3, range: [0, 3] },
        text,
      ),
    ).toThrow();
  });

  it("does not throw when babel-style StringLiteral extra.raw matches", () => {
    const text = '"abc"';
    expect(() =>
      run(
        {
          type: "StringLiteral",
          value: "abc",
          extra: { raw: '"abc"', rawValue: "abc" },
          start: 0,
          end: 5,
          range: [0, 5],
        },
        text,
      ),
    ).not.toThrow();
  });

  it("throws when babel-style StringLiteral extra.raw does not match", () => {
    const text = '"abc"';
    expect(() =>
      run(
        {
          type: "StringLiteral",
          value: "abd",
          extra: { raw: '"abd"', rawValue: "abd" },
          start: 0,
          end: 5,
          range: [0, 5],
        },
        text,
      ),
    ).toThrow();
  });
});
