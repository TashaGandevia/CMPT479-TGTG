import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (expression, end) => ({
  type: "File",
  start: 0,
  end,
  range: [0, end],
  comments: [],
  program: {
    type: "Program",
    start: 0,
    end,
    range: [0, end],
    sourceType: "module",
    comments: [],
    body: [
      {
        type: "ExpressionStatement",
        start: 0,
        end,
        range: [0, end],
        expression,
      },
    ],
  },
});

const run = (ast, text) => postprocess(ast, { parser: "babel", text });

describe("assertRaw (through postprocess)", () => {
  it("does not throw when a Literal raw matches the source text", () => {
    const text = "1;";
    const ast = createAst(
      { type: "Literal", value: 1, raw: "1", start: 0, end: 1, range: [0, 1] },
      2,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("does not throw when a NumericLiteral extra.raw matches the source text", () => {
    const text = "123;";
    const ast = createAst(
      {
        type: "NumericLiteral",
        value: 123,
        extra: { raw: "123", rawValue: 123 },
        start: 0,
        end: 3,
        range: [0, 3],
      },
      4,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("throws when a Literal raw does not match the source text", () => {
    const text = "1;";
    const ast = createAst(
      { type: "Literal", value: 2, raw: "2", start: 0, end: 1, range: [0, 1] },
      2,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("throws when a string literal's raw does not match its slice", () => {
    const text = '"abc";';
    const ast = createAst(
      {
        type: "StringLiteral",
        value: "abc",
        extra: { raw: "'abc'", rawValue: "abc" },
        start: 0,
        end: 5,
        range: [0, 5],
      },
      6,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("does not check nodes that have no raw (e.g. Identifier)", () => {
    const text = "foo;";
    const ast = createAst(
      { type: "Identifier", name: "bar", start: 0, end: 3, range: [0, 3] },
      4,
    );
    expect(() => run(ast, text)).not.toThrow();
  });
});
