import postprocess from "../src/language-js/parse/postprocess/index.js";

const createProgram = (expression, text) => ({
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

const run = (ast, text) => postprocess(ast, { parser: "babel", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when Literal raw matches the source text", () => {
    const text = "1";
    const ast = createProgram(
      { type: "Literal", value: 1, raw: "1", range: [0, 1] },
      text,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("throws when Literal raw does not match the source text", () => {
    const text = "1";
    const ast = createProgram(
      { type: "Literal", value: 2, raw: "2", range: [0, 1] },
      text,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("uses extra.raw for Babel-style literals", () => {
    const text = '"a"';
    const ok = createProgram(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: '"a"', rawValue: "a" },
        range: [0, 3],
      },
      text,
    );
    expect(() => run(ok, text)).not.toThrow();

    const bad = createProgram(
      {
        type: "StringLiteral",
        value: "a",
        extra: { raw: "'a'", rawValue: "a" },
        range: [0, 3],
      },
      text,
    );
    expect(() => run(bad, text)).toThrow();
  });

  it("uses value.raw for TemplateElement", () => {
    const text = "`a`";
    const make = (raw) =>
      createProgram(
        {
          type: "TemplateLiteral",
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              value: { raw, cooked: raw },
              tail: true,
              range: [1, 2],
            },
          ],
          range: [0, 3],
        },
        text,
      );
    expect(() => run(make("a"), text)).not.toThrow();
    expect(() => run(make("b"), text)).toThrow();
  });

  it("ignores nodes that do not carry raw text", () => {
    const text = "foo";
    const ast = createProgram(
      { type: "Identifier", name: "bar", range: [0, 3] },
      text,
    );
    expect(() => run(ast, text)).not.toThrow();
  });
});
