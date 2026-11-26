import postprocess from "../src/language-js/parse/postprocess/index.js";

function createFile(expression, end) {
  return {
    type: "File",
    start: 0,
    end,
    program: {
      type: "Program",
      start: 0,
      end,
      body: [
        {
          type: "ExpressionStatement",
          start: 0,
          end,
          expression,
        },
      ],
      directives: [],
    },
    comments: [],
  };
}

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a string literal raw matches the source text", () => {
    const text = '"a"';
    const ast = createFile(
      {
        type: "StringLiteral",
        start: 0,
        end: 3,
        value: "a",
        extra: { raw: '"a"', rawValue: "a" },
      },
      3,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("throws when a string literal raw differs from the source text", () => {
    const text = '"a"';
    const ast = createFile(
      {
        type: "StringLiteral",
        start: 0,
        end: 3,
        value: "b",
        extra: { raw: '"b"', rawValue: "b" },
      },
      3,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).toThrow();
  });

  it("does not throw for a numeric literal with matching raw", () => {
    const text = "0xFF";
    const ast = createFile(
      {
        type: "NumericLiteral",
        start: 0,
        end: 4,
        value: 255,
        extra: { raw: "0xFF", rawValue: 255 },
      },
      4,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("throws for a numeric literal with mismatching raw", () => {
    const text = "0xFF";
    const ast = createFile(
      {
        type: "NumericLiteral",
        start: 0,
        end: 4,
        value: 255,
        extra: { raw: "255", rawValue: 255 },
      },
      4,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).toThrow();
  });

  it("does not throw for an ESTree Literal with matching raw", () => {
    const text = "'x'";
    const ast = {
      type: "Program",
      start: 0,
      end: 3,
      range: [0, 3],
      body: [
        {
          type: "ExpressionStatement",
          start: 0,
          end: 3,
          range: [0, 3],
          expression: {
            type: "Literal",
            start: 0,
            end: 3,
            range: [0, 3],
            value: "x",
            raw: "'x'",
          },
        },
      ],
      comments: [],
    };
    expect(() => postprocess(ast, { parser: "acorn", text })).not.toThrow();
  });

  it("throws for an ESTree Literal with mismatching raw", () => {
    const text = "'x'";
    const ast = {
      type: "Program",
      start: 0,
      end: 3,
      range: [0, 3],
      body: [
        {
          type: "ExpressionStatement",
          start: 0,
          end: 3,
          range: [0, 3],
          expression: {
            type: "Literal",
            start: 0,
            end: 3,
            range: [0, 3],
            value: "x",
            raw: '"x"',
          },
        },
      ],
      comments: [],
    };
    expect(() => postprocess(ast, { parser: "acorn", text })).toThrow();
  });

  it("uses value.raw for TemplateElement (matching)", () => {
    const text = "`a`";
    const ast = createFile(
      {
        type: "TemplateLiteral",
        start: 0,
        end: 3,
        expressions: [],
        quasis: [
          {
            type: "TemplateElement",
            start: 1,
            end: 2,
            value: { raw: "a", cooked: "a" },
            tail: true,
          },
        ],
      },
      3,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("uses value.raw for TemplateElement (mismatching)", () => {
    const text = "`a`";
    const ast = createFile(
      {
        type: "TemplateLiteral",
        start: 0,
        end: 3,
        expressions: [],
        quasis: [
          {
            type: "TemplateElement",
            start: 1,
            end: 2,
            value: { raw: "z", cooked: "z" },
            tail: true,
          },
        ],
      },
      3,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).toThrow();
  });

  it("ignores nodes without raw", () => {
    const text = "foo";
    const ast = createFile(
      { type: "Identifier", start: 0, end: 3, name: "foo" },
      3,
    );
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });
});
