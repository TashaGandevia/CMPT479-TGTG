import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const createOptions = (text) => ({ parser: "babel", text });

const createProgram = (expression, text) => ({
  type: "Program",
  body: [
    {
      type: "ExpressionStatement",
      expression,
      range: [0, text.length],
    },
  ],
  range: [0, text.length],
  comments: [],
});

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a literal's raw matches the source text", () => {
    const text = "123;";
    const ast = createProgram(
      { type: "Literal", value: 123, raw: "123", range: [0, 3] },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("does not throw when a string literal's raw matches the source text", () => {
    const text = '"abc";';
    const ast = createProgram(
      { type: "Literal", value: "abc", raw: '"abc"', range: [0, 5] },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("throws when a literal's raw differs from the source slice", () => {
    const text = "123;";
    const ast = createProgram(
      { type: "Literal", value: 456, raw: "456", range: [0, 3] },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).toThrow();
  });

  it("uses value.raw for TemplateElement nodes (matching)", () => {
    const text = "`abc`;";
    const ast = createProgram(
      {
        type: "TemplateLiteral",
        expressions: [],
        quasis: [
          {
            type: "TemplateElement",
            value: { raw: "abc", cooked: "abc" },
            tail: true,
            range: [1, 4],
          },
        ],
        range: [0, 5],
      },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("uses value.raw for TemplateElement nodes (mismatching)", () => {
    const text = "`abc`;";
    const ast = createProgram(
      {
        type: "TemplateLiteral",
        expressions: [],
        quasis: [
          {
            type: "TemplateElement",
            value: { raw: "xyz", cooked: "xyz" },
            tail: true,
            range: [1, 4],
          },
        ],
        range: [0, 5],
      },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).toThrow();
  });

  it("ignores nodes that do not carry raw text", () => {
    const text = "foo;";
    const ast = createProgram(
      { type: "Identifier", name: "bar", raw: "nonsense", range: [0, 3] },
      text,
    );
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });
});
