import postprocess from "../src/language-js/parse/postprocess/index.js";

const createProgram = (body) => ({
  type: "Program",
  body,
  comments: [],
  range: [0, 100],
});

const run = (body, text) =>
  postprocess(createProgram(body), { parser: "acorn", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a Literal's raw matches the source text", () => {
    const text = "42;";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 3],
        expression: { type: "Literal", value: 42, raw: "42", range: [0, 2] },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("does not throw for a string Literal whose raw includes quotes", () => {
    const text = "'a';";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 4],
        expression: { type: "Literal", value: "a", raw: "'a'", range: [0, 3] },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("throws when a Literal's raw does not match the source text", () => {
    const text = "42;";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 3],
        expression: { type: "Literal", value: 43, raw: "43", range: [0, 2] },
      },
    ];
    expect(() => run(body, text)).toThrow();
  });

  it("ignores nodes that do not carry raw text", () => {
    const text = "foo;";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 4],
        // Range deliberately does not correspond to anything meaningful
        expression: { type: "Identifier", name: "bar", range: [0, 3] },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("uses value.raw for a matching TemplateElement", () => {
    const text = "`abc`;";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 6],
        expression: {
          type: "TemplateLiteral",
          range: [0, 5],
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "abc", cooked: "abc" },
              tail: true,
              range: [1, 4],
            },
          ],
        },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("throws for a TemplateElement whose value.raw mismatches the source", () => {
    const text = "`abc`;";
    const body = [
      {
        type: "ExpressionStatement",
        range: [0, 6],
        expression: {
          type: "TemplateLiteral",
          range: [0, 5],
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              value: { raw: "xyz", cooked: "xyz" },
              tail: true,
              range: [1, 4],
            },
          ],
        },
      },
    ];
    expect(() => run(body, text)).toThrow();
  });
});
