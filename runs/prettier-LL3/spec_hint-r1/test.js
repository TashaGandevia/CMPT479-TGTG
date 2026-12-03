import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (expression, end) => ({
  type: "Program",
  range: [0, end],
  body: [
    {
      type: "ExpressionStatement",
      expression,
      range: expression.range ?? [expression.start, expression.end],
    },
  ],
  comments: [],
});

const run = (ast, text) =>
  postprocess(ast, { parser: "espree", text, originalText: text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a Literal raw matches the source slice", () => {
    const text = "123";
    const ast = createAst(
      { type: "Literal", value: 123, raw: "123", range: [0, 3] },
      text.length,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("throws when a Literal raw does not match the source slice", () => {
    const text = "123";
    const ast = createAst(
      { type: "Literal", value: 123, raw: "124", range: [0, 3] },
      text.length,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("uses extra.raw for Babel-style literals (matching)", () => {
    const text = '"a"';
    const ast = createAst(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: '"a"', rawValue: "a" },
        start: 0,
        end: 3,
      },
      text.length,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("uses extra.raw for Babel-style literals (mismatching)", () => {
    const text = '"a"';
    const ast = createAst(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: "'a'", rawValue: "a" },
        start: 0,
        end: 3,
      },
      text.length,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("uses value.raw for TemplateElement (matching)", () => {
    const text = "`abc`";
    const ast = createAst(
      {
        type: "TemplateLiteral",
        expressions: [],
        range: [0, 5],
        quasis: [
          {
            type: "TemplateElement",
            value: { raw: "abc", cooked: "abc" },
            range: [1, 4],
          },
        ],
      },
      text.length,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("uses value.raw for TemplateElement (mismatching)", () => {
    const text = "`abc`";
    const ast = createAst(
      {
        type: "TemplateLiteral",
        expressions: [],
        range: [0, 5],
        quasis: [
          {
            type: "TemplateElement",
            value: { raw: "xyz", cooked: "xyz" },
            range: [1, 4],
          },
        ],
      },
      text.length,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("ignores nodes that are not raw-bearing, even with wrong locations", () => {
    const text = "foo";
    const ast = createAst(
      { type: "Identifier", name: "bar", raw: "nope", range: [0, 3] },
      text.length,
    );
    expect(() => run(ast, text)).not.toThrow();
  });
});
