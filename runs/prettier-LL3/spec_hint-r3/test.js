import postprocess from "../src/language-js/parse/postprocess/index.js";

const createLiteralAst = (raw, range) => ({
  type: "File",
  start: 0,
  end: 2,
  range: [0, 2],
  program: {
    type: "Program",
    start: 0,
    end: 2,
    range: [0, 2],
    sourceType: "module",
    body: [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 2,
        range: [0, 2],
        expression: {
          type: "Literal",
          value: 1,
          raw,
          start: range[0],
          end: range[1],
          range,
        },
      },
    ],
  },
  comments: [],
});

describe("assertRaw (via postprocess)", () => {
  it("does not throw when raw matches the source text slice", () => {
    const text = "1;";
    const ast = createLiteralAst("1", [0, 1]);
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });

  it("throws when raw does not match the source text slice", () => {
    const text = "1;";
    const ast = createLiteralAst("2", [0, 1]);
    expect(() => postprocess(ast, { parser: "babel", text })).toThrow();
  });

  it("ignores nodes that do not carry raw text", () => {
    const text = "a;";
    const ast = {
      type: "File",
      start: 0,
      end: 2,
      range: [0, 2],
      program: {
        type: "Program",
        start: 0,
        end: 2,
        range: [0, 2],
        sourceType: "module",
        body: [
          {
            type: "ExpressionStatement",
            start: 0,
            end: 2,
            range: [0, 2],
            expression: {
              type: "Identifier",
              name: "zzz",
              raw: "mismatch",
              start: 0,
              end: 1,
              range: [0, 1],
            },
          },
        ],
      },
      comments: [],
    };
    expect(() => postprocess(ast, { parser: "babel", text })).not.toThrow();
  });
});
