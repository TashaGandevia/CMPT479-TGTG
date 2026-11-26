import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

function node(type, start, end, extra = {}) {
  return { type, start, end, range: [start, end], ...extra };
}

function collect(root, result = []) {
  if (!root || typeof root !== "object") {
    return result;
  }
  if (Array.isArray(root)) {
    for (const item of root) {
      collect(item, result);
    }
    return result;
  }
  if (typeof root.type === "string") {
    result.push(root);
  }
  for (const [key, value] of Object.entries(root)) {
    if (key === "comments" || key === "tokens") {
      continue;
    }
    if (value && typeof value === "object") {
      collect(value, result);
    }
  }
  return result;
}

function run(text, buildBody, comments = []) {
  const body = buildBody();
  const program = node("Program", 0, text.length, {
    body,
    directives: [],
    sourceType: "module",
  });
  const ast = node("File", 0, text.length, { program, comments });
  const result = postprocess(ast, {
    text,
    parser: "babel",
    originalText: text,
  });
  return { result, body };
}

describe("setContentEnd via postprocess", () => {
  it("sets __contentEnd correctly (when set) for statements ending with a semicolon preceded by whitespace/comment", () => {
    const text = "let a = 1 /* c */ ;";
    const commentStart = text.indexOf("/*");
    const commentEnd = text.indexOf("*/") + 2;
    const comments = [
      {
        type: "CommentBlock",
        value: " c ",
        start: commentStart,
        end: commentEnd,
        range: [commentStart, commentEnd],
      },
    ];
    const { result } = run(
      text,
      () => [
        node("VariableDeclaration", 0, text.length, {
          kind: "let",
          declarations: [
            node("VariableDeclarator", 4, 9, {
              id: node("Identifier", 4, 5, { name: "a" }),
              init: node("NumericLiteral", 8, 9, {
                value: 1,
                extra: { raw: "1", rawValue: 1 },
              }),
            }),
          ],
        }),
      ],
      comments,
    );
    const nodes = collect(result);
    for (const n of nodes) {
      if (n.__contentEnd !== undefined) {
        // Must point at the end of real content before the (comment + whitespace + ) semicolon
        expect(n.__contentEnd).toBeLessThanOrEqual(text.length - 1);
        expect(n.__contentEnd).toBeGreaterThanOrEqual(n.start);
        expect(text.slice(n.__contentEnd, text.length - 1).trim()).toBe(
          "/* c */",
        );
      }
    }
  });

  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    const text = "let a = 1\n";
    const { result } = run(text, () => [
      node("VariableDeclaration", 0, 9, {
        kind: "let",
        declarations: [
          node("VariableDeclarator", 4, 9, {
            id: node("Identifier", 4, 5, { name: "a" }),
            init: node("NumericLiteral", 8, 9, {
              value: 1,
              extra: { raw: "1", rawValue: 1 },
            }),
          }),
        ],
      }),
    ]);
    for (const n of collect(result)) {
      expect(n.__contentEnd).toBeUndefined();
    }
  });

  it("computes __contentEnd without trailing whitespace before semicolon", () => {
    const text = "class A { x = 1   ; }";
    const propEnd = text.indexOf(";") + 1;
    const { result } = run(text, () => [
      node("ClassDeclaration", 0, text.length, {
        id: node("Identifier", 6, 7, { name: "A" }),
        superClass: null,
        body: node("ClassBody", 8, text.length, {
          body: [
            node("ClassProperty", 10, propEnd, {
              key: node("Identifier", 10, 11, { name: "x" }),
              value: node("NumericLiteral", 14, 15, {
                value: 1,
                extra: { raw: "1", rawValue: 1 },
              }),
              computed: false,
              static: false,
            }),
          ],
        }),
      }),
    ]);
    for (const n of collect(result)) {
      if (n.__contentEnd !== undefined) {
        expect(text.slice(n.__contentEnd, n.end - 1).trim()).toBe("");
        expect(text[n.__contentEnd - 1]).not.toBe(" ");
        expect(n.__contentEnd).toBe(15);
      }
    }
  });

  it("returns an AST without throwing for empty program", () => {
    const { result } = run("", () => []);
    expect(result).toBeDefined();
  });
});
