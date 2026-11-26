import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const createLiteralAst = (raw, text) => {
  const literal = {
    type: "Literal",
    value: 1,
    raw,
    start: 0,
    end: text.length - 1,
    range: [0, text.length - 1],
  };
  return {
    type: "Program",
    start: 0,
    end: text.length,
    range: [0, text.length],
    body: [
      {
        type: "ExpressionStatement",
        start: 0,
        end: text.length,
        range: [0, text.length],
        expression: literal,
      },
    ],
    comments: [],
  };
};

describe("assertRaw (through postprocess)", () => {
  it("does not throw when the literal raw matches the source text", () => {
    const text = "1;";
    const ast = createLiteralAst("1", text);
    expect(() => postprocess(ast, { parser: "acorn", text })).not.toThrow();
  });

  it("throws when the literal raw does not match the source text", () => {
    const text = "1;";
    const ast = createLiteralAst("2", text);
    expect(() => postprocess(ast, { parser: "acorn", text })).toThrow();
  });

  it("ignores nodes that do not carry a raw value", () => {
    const text = "foo;";
    const ast = {
      type: "Program",
      start: 0,
      end: 4,
      range: [0, 4],
      body: [
        {
          type: "ExpressionStatement",
          start: 0,
          end: 4,
          range: [0, 4],
          expression: {
            type: "Identifier",
            name: "bar",
            start: 0,
            end: 3,
            range: [0, 3],
          },
        },
      ],
      comments: [],
    };
    expect(() => postprocess(ast, { parser: "acorn", text })).not.toThrow();
  });

  const createTemplateAst = (raw) => {
    const text = "`a`;";
    return {
      ast: {
        type: "Program",
        start: 0,
        end: 4,
        range: [0, 4],
        body: [
          {
            type: "ExpressionStatement",
            start: 0,
            end: 4,
            range: [0, 4],
            expression: {
              type: "TemplateLiteral",
              start: 0,
              end: 3,
              range: [0, 3],
              expressions: [],
              quasis: [
                {
                  type: "TemplateElement",
                  start: 1,
                  end: 2,
                  range: [1, 2],
                  value: { raw, cooked: raw },
                  tail: true,
                },
              ],
            },
          },
        ],
        comments: [],
      },
      text,
    };
  };

  it("uses value.raw for TemplateElement and accepts a matching one", () => {
    const { ast, text } = createTemplateAst("a");
    expect(() => postprocess(ast, { parser: "acorn", text })).not.toThrow();
  });

  it("throws for a TemplateElement whose value.raw does not match", () => {
    const { ast, text } = createTemplateAst("b");
    expect(() => postprocess(ast, { parser: "acorn", text })).toThrow();
  });
});
