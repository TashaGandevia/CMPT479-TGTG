import postprocess from "../src/language-js/parse/postprocess/index.js";

const createAst = (text, expression) => ({
  type: "Program",
  body: [
    {
      type: "ExpressionStatement",
      expression,
      range: [0, text.length],
      start: 0,
      end: text.length,
    },
  ],
  comments: [],
  range: [0, text.length],
  start: 0,
  end: text.length,
});

const createOptions = (text) => ({ parser: "acorn", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a Literal's raw matches the source text", () => {
    const text = "1";
    const ast = createAst(text, {
      type: "Literal",
      value: 1,
      raw: "1",
      range: [0, 1],
      start: 0,
      end: 1,
    });
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("throws when a Literal's raw does not match the source text", () => {
    const text = "1";
    const ast = createAst(text, {
      type: "Literal",
      value: 2,
      raw: "2",
      range: [0, 1],
      start: 0,
      end: 1,
    });
    expect(() => postprocess(ast, createOptions(text))).toThrow();
  });

  it("does not throw for a string Literal with matching raw", () => {
    const text = '"abc"';
    const ast = createAst(text, {
      type: "Literal",
      value: "abc",
      raw: '"abc"',
      range: [0, 5],
      start: 0,
      end: 5,
    });
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("uses value.raw for TemplateElement and passes when it matches", () => {
    const text = "`abc`";
    const ast = createAst(text, {
      type: "TemplateLiteral",
      expressions: [],
      quasis: [
        {
          type: "TemplateElement",
          value: { raw: "abc", cooked: "abc" },
          tail: true,
          range: [1, 4],
          start: 1,
          end: 4,
        },
      ],
      range: [0, 5],
      start: 0,
      end: 5,
    });
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });

  it("throws for a TemplateElement whose value.raw differs from the text", () => {
    const text = "`abc`";
    const ast = createAst(text, {
      type: "TemplateLiteral",
      expressions: [],
      quasis: [
        {
          type: "TemplateElement",
          value: { raw: "xyz", cooked: "xyz" },
          tail: true,
          range: [1, 4],
          start: 1,
          end: 4,
        },
      ],
      range: [0, 5],
      start: 0,
      end: 5,
    });
    expect(() => postprocess(ast, createOptions(text))).toThrow();
  });

  it("ignores nodes that are not raw-carrying types", () => {
    const text = "a";
    const ast = createAst(text, {
      type: "Identifier",
      name: "a",
      raw: "completely different",
      range: [0, 1],
      start: 0,
      end: 1,
    });
    expect(() => postprocess(ast, createOptions(text))).not.toThrow();
  });
});
