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

const literal = (raw, text) => ({
  type: "Literal",
  value: Number(raw),
  raw,
  start: 0,
  end: text.length - 1,
  range: [0, text.length - 1],
});

describe("assertRaw (via postprocess)", () => {
  it("does not throw when the literal raw matches the source text", () => {
    const text = "1;";
    const ast = createAst(literal("1", text), text.length);
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("does not throw for multi-character literals with matching raw", () => {
    const text = "12345;";
    const ast = createAst(literal("12345", text), text.length);
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("ignores nodes that do not carry a raw value", () => {
    const text = "foo;";
    const ast = createAst(
      {
        type: "Identifier",
        name: "foo",
        start: 0,
        end: 3,
        range: [0, 3],
      },
      text.length,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("throws when the literal raw does not match the source text", () => {
    const text = "1;";
    const ast = createAst(literal("2", text), text.length);
    expect(() => postprocess(ast, { parser: "babel", text })).toThrow();
  });
});
