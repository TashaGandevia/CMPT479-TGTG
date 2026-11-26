import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (node, text) => ({
  type: "Program",
  body: [
    {
      type: "ExpressionStatement",
      expression: node,
      range: [0, text.length],
    },
  ],
  comments: [],
  range: [0, text.length],
});

const run = (node, text) =>
  postprocess(createAst(node, text), { parser: "acorn", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a Literal raw matches the source text", () => {
    const text = "'a'";
    const node = { type: "Literal", value: "a", raw: "'a'", range: [0, 3] };
    expect(() => run(node, text)).not.toThrow();
  });

  it("throws when a Literal raw does not match the source text slice", () => {
    const text = "'a'";
    const node = { type: "Literal", value: "b", raw: "'b'", range: [0, 3] };
    expect(() => run(node, text)).toThrow();
  });

  it("uses extra.raw for Babel-style literals", () => {
    const text = "42";
    const good = {
      type: "NumericLiteral",
      value: 42,
      extra: { raw: "42", rawValue: 42 },
      range: [0, 2],
    };
    expect(() => run(good, text)).not.toThrow();

    const bad = {
      type: "NumericLiteral",
      value: 43,
      extra: { raw: "43", rawValue: 43 },
      range: [0, 2],
    };
    expect(() => run(bad, text)).toThrow();
  });

  it("uses value.raw for TemplateElement", () => {
    const text = "`abc`";
    const good = {
      type: "TemplateElement",
      value: { raw: "abc", cooked: "abc" },
      range: [1, 4],
    };
    expect(() =>
      postprocess(
        createAst(
          {
            type: "TemplateLiteral",
            expressions: [],
            quasis: [good],
            range: [0, 5],
          },
          text,
        ),
        { parser: "acorn", text },
      ),
    ).not.toThrow();

    const bad = {
      type: "TemplateElement",
      value: { raw: "xyz", cooked: "xyz" },
      range: [1, 4],
    };
    expect(() =>
      postprocess(
        createAst(
          {
            type: "TemplateLiteral",
            expressions: [],
            quasis: [bad],
            range: [0, 5],
          },
          text,
        ),
        { parser: "acorn", text },
      ),
    ).toThrow();
  });

  it("ignores nodes that have no raw", () => {
    const text = "foo";
    const node = { type: "Identifier", name: "bar", range: [0, 3] };
    expect(() => run(node, text)).not.toThrow();
  });
});
