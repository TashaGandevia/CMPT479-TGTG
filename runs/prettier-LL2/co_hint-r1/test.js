import * as prettier from "../src/index.js";
import { commentsPropertyInOptions } from "../src/constants.js";
import {
  locEndWithFullText,
  locStart,
  shouldAddContentEnd,
} from "../src/language-js/location/index.js";
import { stripComments } from "../src/language-js/utilities/strip-comments.js";

const snippets = {
  babel: [
    "let a = 1 ;",
    "let a = 1 /* c */ ;",
    "a = 1   ;\n",
    "a /* c */ ;",
    "a // c\n;",
    "import x from 'x' ;",
    "import x from 'x' /* c */ ;",
    "export { a } ;",
    "export default a ;",
    "export * from 'x' /* c */ ;",
    "class A { a = 1 ; }",
    "class A { a = 1 /* c */ ; }",
    "class A { static b ; }",
    "class A { a = 1 // c\n ; }",
    "foo( a , b ) ;",
    "let a = 1",
    "class A { a = 1 }",
    "var a = ';' ;",
    "var a = 1 ; var b = 2 ;",
  ],
  typescript: [
    "type A = 1 ;",
    "type A = 1 /* c */ ;",
    "declare const a: number ;",
    "declare function f(): void /* c */ ;",
    "abstract class A { abstract a: number ; abstract b(): void /* c */ ; }",
    "class A { a: number = 1 /* c */ ; declare b: string ; }",
    "interface A { a: string ; b: number /* c */ ; }",
    "import x = require('x') ;",
    "import type { A } from 'a' ;",
    "export = a ;",
    "export type { A } ;",
    "let a: number = 1 ;",
    "let a: number = 1 /* c */ ;",
    "class A { a ; b /* c */ ; }",
    "type A = 1",
  ],
};

function walk(root, callback) {
  const seen = new Set();
  const stack = [root];
  while (stack.length > 0) {
    const value = stack.pop();
    if (!value || typeof value !== "object" || seen.has(value)) {
      continue;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push(item);
      }
      continue;
    }
    if (typeof value.type === "string") {
      callback(value);
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "comments" || key === "tokens") {
        continue;
      }
      stack.push(child);
    }
  }
}

function expectedContentEnd(node, comments, text) {
  if (!shouldAddContentEnd(node)) {
    return undefined;
  }
  let end = locEndWithFullText(node);
  if (text[end - 1] !== ";") {
    return undefined;
  }
  const stripped = stripComments({
    [commentsPropertyInOptions]: comments,
    originalText: text,
  });
  end -= 1;
  const before = stripped.slice(locStart(node), end);
  const cleaned = before.trimEnd();
  return end - (before.length - cleaned.length);
}

async function parse(code, parser) {
  const { ast, text } = await prettier.__debug.parse(code, { parser });
  return { ast, text };
}

describe("setContentEnd (via postprocess)", () => {
  for (const [parser, codes] of Object.entries(snippets)) {
    for (const code of codes) {
      it(`${parser}: sets __contentEnd consistently for ${JSON.stringify(code)}`, async () => {
        const { ast, text } = await parse(code, parser);
        const comments = ast.comments ?? [];
        walk(ast, (node) => {
          const expected = expectedContentEnd(node, comments, text);
          if (expected === undefined) {
            expect(node.__contentEnd).toBeUndefined();
          } else {
            expect(node.__contentEnd).toBe(expected);
          }
        });
      });
    }
  }

  it("does not set __contentEnd when the node does not end with a semicolon", async () => {
    for (const [parser, code] of [
      ["babel", "let a = 1"],
      ["babel", "class A { a = 1 }"],
      ["typescript", "type A = 1"],
    ]) {
      const { ast } = await parse(code, parser);
      walk(ast, (node) => {
        expect(node.__contentEnd).toBeUndefined();
      });
    }
  });

  it("sets __contentEnd for at least one node and it lies before the semicolon", async () => {
    let found = 0;
    for (const [parser, codes] of Object.entries(snippets)) {
      for (const code of codes) {
        const { ast, text } = await parse(code, parser);
        walk(ast, (node) => {
          if (node.__contentEnd !== undefined) {
            found++;
            const end = locEndWithFullText(node);
            expect(text[end - 1]).toBe(";");
            expect(node.__contentEnd).toBeLessThanOrEqual(end - 1);
            expect(node.__contentEnd).toBeGreaterThan(locStart(node));
          }
        });
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it("ignores whitespace and comments between content and semicolon", async () => {
    const withSpaces = [];
    const compact = [];
    const codeSpaced = "class A { a = 1   /* c */   ; }";
    const codeCompact = "class A { a = 1; }";
    const spaced = await parse(codeSpaced, "babel");
    const tight = await parse(codeCompact, "babel");
    walk(spaced.ast, (node) => {
      if (node.__contentEnd !== undefined) {
        withSpaces.push(spaced.text.slice(locStart(node), node.__contentEnd));
      }
    });
    walk(tight.ast, (node) => {
      if (node.__contentEnd !== undefined) {
        compact.push(tight.text.slice(locStart(node), node.__contentEnd));
      }
    });
    expect(withSpaces.length).toBe(compact.length);
    for (const [index, content] of withSpaces.entries()) {
      // The content up to __contentEnd, with comments/whitespace removed at the end
      expect(content.endsWith(" ")).toBe(false);
      expect(content.replace(/\s*\/\*.*?\*\/\s*/g, "")).toBe(compact[index]);
    }
  });
});
