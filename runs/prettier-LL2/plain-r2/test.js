import * as prettier from "../index.js";

const parse = (text, parser) => prettier.__debug.parse(text, { parser }).ast;

function collectNodes(root) {
  const result = [];
  const seen = new Set();
  const visit = (value, key) => {
    if (!value || typeof value !== "object" || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    if (key === "comments" || key === "tokens") {
      return;
    }
    if (typeof value.type === "string") {
      result.push(value);
    }
    for (const [childKey, child] of Object.entries(value)) {
      visit(child, childKey);
    }
  };
  visit(root);
  return result;
}

const stripCommentsSimple = (string) =>
  string.replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

const snippets = [
  "class A { a = 1 ; }",
  "class A { a = 1 /* c */ ; }",
  "class A { a = 1 // c\n ; }",
  "class A { a = 1; b = 2 ; static c ; }",
  "class A { a = 1\n b = 2 }",
  "class A { a }",
  "const a = 1 ;",
  "foo( ) ;",
  "foo()\nbar()",
  "type A = string ;",
  "interface B { a: string ; }",
  "abstract class C { abstract a: string ; accessor b = 1 ; }",
  "export default a ;",
  "import a from 'a' ;",
];

const parsers = ["babel", "babel-ts", "typescript", "flow", "acorn", "espree"];

describe("setContentEnd (through postprocess)", () => {
  for (const parser of parsers) {
    for (const text of snippets) {
      it(`${parser}: keeps __contentEnd consistent for ${JSON.stringify(text)}`, () => {
        let ast;
        try {
          ast = parse(text, parser);
        } catch {
          // Snippet is not valid for this parser.
          return;
        }

        for (const node of collectNodes(ast)) {
          if (node.__contentEnd === undefined) {
            continue;
          }
          const contentEnd = node.__contentEnd;
          expect(Number.isInteger(contentEnd)).toBe(true);
          expect(contentEnd).toBeGreaterThan(0);
          expect(contentEnd).toBeLessThanOrEqual(text.length);

          // Content must not end with whitespace
          expect(/\s/.test(text[contentEnd - 1])).toBe(false);

          // After content end there is only whitespace/comments and then ';'
          const rest = stripCommentsSimple(text.slice(contentEnd)).trimStart();
          expect(rest.startsWith(";")).toBe(true);
        }
      });
    }
  }

  it("does not set __contentEnd on nodes that do not end with a semicolon", () => {
    const text = "class A { a = 1\n b = 2 }";
    const ast = parse(text, "babel");
    for (const node of collectNodes(ast)) {
      if (node.__contentEnd !== undefined) {
        // Only possible if node text ends with a semicolon
        expect(text[node.end - 1]).toBe(";");
      }
    }
  });

  it("does not set __contentEnd when there is no semicolon at all", () => {
    const text = "foo()\nbar()\nclass A { a = 1\n b }";
    const ast = parse(text, "babel");
    const withContentEnd = collectNodes(ast).filter(
      (node) => node.__contentEnd !== undefined,
    );
    expect(withContentEnd).toEqual([]);
  });

  it("does not throw and is deterministic when parsing the same text twice", () => {
    const text = "class A { a = 1 /* c */ ; b = 2 ; }";
    const first = collectNodes(parse(text, "babel")).map(
      (node) => node.__contentEnd,
    );
    const second = collectNodes(parse(text, "babel")).map(
      (node) => node.__contentEnd,
    );
    expect(second).toEqual(first);
  });

  it("ignores semicolons inside comments when computing content end", () => {
    const text = "class A { a = 1 /* ; */ ; }";
    const ast = parse(text, "babel");
    for (const node of collectNodes(ast)) {
      if (node.__contentEnd !== undefined) {
        expect(text.slice(0, node.__contentEnd).trimEnd()).toBe(
          text.slice(0, node.__contentEnd),
        );
        // content end must be before the comment
        expect(node.__contentEnd).toBeLessThanOrEqual(text.indexOf("/*"));
      }
    }
  });
});
