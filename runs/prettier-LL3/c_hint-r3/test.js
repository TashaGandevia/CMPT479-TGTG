import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (expression, text) => ({
  type: "Program",
  start: 0,
  end: text.length,
  body: [
    {
      type: "ExpressionStatement",
      start: 0,
      end: text.length,
      expression,
    },
  ],
  comments: [],
});

const run = (ast, text) => postprocess(ast, { parser: "babel", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when the raw value matches the source text", () => {
    const text = "123";
    const ast = createAst(
      {
        type: "NumericLiteral",
        start: 0,
        end: 3,
        value: 123,
        extra: { raw: "123", rawValue: 123 },
      },
      text,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("throws when the raw value does not match the source text", () => {
    const text = "123";
    const ast = createAst(
      {
        type: "NumericLiteral",
        start: 0,
        end: 3,
        value: 123,
        extra: { raw: "456", rawValue: 123 },
      },
      text,
    );
    expect(() => run(ast, text)).toThrow();
  });

  it("supports string literals using `raw` property (Literal)", () => {
    const text = "'a'";
    const good = createAst(
      { type: "Literal", start: 0, end: 3, value: "a", raw: "'a'" },
      text,
    );
    expect(() => run(good, text)).not.toThrow();

    const bad = createAst(
      { type: "Literal", start: 0, end: 3, value: "a", raw: '"a"' },
      text,
    );
    expect(() => run(bad, text)).toThrow();
  });

  it("ignores nodes that do not carry raw text", () => {
    const text = "foo";
    const ast = createAst(
      {
        type: "Identifier",
        start: 0,
        end: 3,
        name: "foo",
        raw: "completely different",
        extra: { raw: "other" },
      },
      text,
    );
    expect(() => run(ast, text)).not.toThrow();
  });

  it("uses `value.raw` for TemplateElement nodes", () => {
    const text = "`ab`";
    const makeAst = (raw) =>
      createAst(
        {
          type: "TemplateLiteral",
          start: 0,
          end: 4,
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              start: 1,
              end: 3,
              value: { raw, cooked: "ab" },
              tail: true,
            },
          ],
        },
        text,
      );

    expect(() => run(makeAst("ab"), text)).not.toThrow();
    expect(() => run(makeAst("xy"), text)).toThrow();
  });
});
