import * as prettier from "../src/index.js";
import {
  locEndWithFullText,
  locStart,
} from "../src/language-js/location/index.js";

const parse = (text, parser) => prettier.__debug.parse(text, { parser }).ast;

function collectNodes(root) {
  const result = [];
  const seen = new Set();
  const stack = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (!value || typeof value !== "object" || seen.has(value)) {
      continue;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      stack.push(...value);
      continue;
    }
    if (typeof value.type === "string") {
      result.push(value);
    }
    for (const key of Object.keys(value)) {
      if (
        key === "comments" ||
        key === "tokens" ||
        key === "loc" ||
        key === "range"
      ) {
        continue;
      }
      stack.push(value[key]);
    }
  }
  return result;
}

function nodesWithContentEnd(text, parser) {
  const ast = parse(text, parser);
  return collectNodes(ast).filter((node) => node.__contentEnd !== undefined);
}

const samples = [
  "class A { a = 1; }",
  "class A { a = 1 ; }",
  "class A { a = 1   /* c */ ; }",
  "class A { a = 1 // c\n ; }",
  "class A { a = 1 }",
  "class A { a; b = 2;\n c = 3 /* x */ /* y */ ;\n }",
  "const a = 1;",
  "foo();",
  "foo()",
  "abstract class B { abstract x: number; y: string = 'a' ; }",
];

describe("setContentEnd (via postprocess)", () => {
  for (const parser of ["babel", "typescript"]) {
    describe(parser, () => {
      for (const text of samples) {
        it(`only sets valid __contentEnd for ${JSON.stringify(text)}`, () => {
          let ast;
          try {
            ast = parse(text, parser);
          } catch {
            // Some samples (e.g. TS-only syntax) are not valid for every parser.
            return;
          }
          for (const node of collectNodes(ast)) {
            if (node.__contentEnd === undefined) {
              continue;
            }
            const end = locEndWithFullText(node);
            // Only set when the node ends with a semicolon
            expect(text[end - 1]).toBe(";");
            expect(typeof node.__contentEnd).toBe("number");
            // Content end is before the semicolon, and after node start
            expect(node.__contentEnd).toBeLessThanOrEqual(end - 1);
            expect(node.__contentEnd).toBeGreaterThan(locStart(node));
            // Trailing whitespace before the semicolon is trimmed
            const last = text[node.__contentEnd - 1];
            expect(/\s/u.test(last)).toBe(false);
          }
        });
      }
    });
  }

  it("does not throw and does not set __contentEnd when there is no semicolon", () => {
    const text = "class A { a = 1 }";
    expect(() => parse(text, "babel")).not.toThrow();
    for (const node of nodesWithContentEnd(text, "babel")) {
      // Should never happen, as the node doesn't end with ";"
      expect(text[locEndWithFullText(node) - 1]).toBe(";");
    }
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "class A { a = 1   /* c */ ; }";
    const nodes = nodesWithContentEnd(text, "babel");
    for (const node of nodes) {
      // comment is stripped, so content end is right after `1`
      expect(text.slice(node.__contentEnd - 1, node.__contentEnd)).toBe("1");
    }
  });

  it("ignores line comments between the content and the semicolon", () => {
    const text = "class A { a = 1 // c\n ; }";
    const nodes = nodesWithContentEnd(text, "babel");
    for (const node of nodes) {
      expect(text.slice(node.__contentEnd - 1, node.__contentEnd)).toBe("1");
    }
  });

  it("sets contentEnd right before the semicolon when there is no whitespace", () => {
    const text = "class A { a = 1; }";
    const nodes = nodesWithContentEnd(text, "babel");
    for (const node of nodes) {
      expect(text[node.__contentEnd]).toBe(";");
    }
  });
});
