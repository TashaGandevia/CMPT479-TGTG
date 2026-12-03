import { babel } from "../src/language-js/parse/babel.js";

function parse(text) {
  return babel.parse(text, { parser: "babel" });
}

function collectContentEndNodes(ast) {
  const seen = new Set();
  const result = [];
  const walk = (value) => {
    if (!value || typeof value !== "object" || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item);
      }
      return;
    }
    if (typeof value.type === "string" && "__contentEnd" in value) {
      result.push(value);
    }
    for (const key of Object.keys(value)) {
      if (key === "comments" || key === "tokens") {
        continue;
      }
      walk(value[key]);
    }
  };
  walk(ast);
  return result;
}

const sources = [
  "class A {\n  a = 1   ;\n}\n",
  "class A {\n  a = 1 /* comment */ ;\n}\n",
  "class A {\n  a = 1 // comment\n  ;\n}\n",
  "class A {\n  static b = foo()  ;\n  c;\n}\n",
  "const x = 1   ;\n",
  "x = 1 /* c */ ;\n",
  "foo()  ;\n",
  "export default 1  ;\n",
  "import a from 'a'  ;\n",
  "class A { a = 1 }\n",
  "const y = 2\n",
];

describe("setContentEnd (via postprocess)", () => {
  it("does not throw for various inputs", () => {
    for (const text of sources) {
      expect(() => parse(text)).not.toThrow();
    }
  });

  it("sets __contentEnd only for nodes ending with a semicolon", () => {
    for (const text of sources) {
      const ast = parse(text);
      for (const node of collectContentEndNodes(ast)) {
        if (node.__contentEnd === undefined) {
          continue;
        }
        expect(text[node.end - 1]).toBe(";");
      }
    }
  });

  it("places __contentEnd before the semicolon with trailing whitespace trimmed", () => {
    for (const text of sources) {
      const ast = parse(text);
      for (const node of collectContentEndNodes(ast)) {
        const contentEnd = node.__contentEnd;
        if (contentEnd === undefined) {
          continue;
        }
        expect(typeof contentEnd).toBe("number");
        expect(contentEnd).toBeGreaterThan(node.start);
        expect(contentEnd).toBeLessThan(node.end);
        // The character right before contentEnd is not whitespace
        expect(/\s/.test(text[contentEnd - 1])).toBe(false);
      }
    }
  });

  it("does not set __contentEnd when there is no trailing semicolon", () => {
    const text = "class A { a = 1 }\n";
    const ast = parse(text);
    for (const node of collectContentEndNodes(ast)) {
      expect(node.__contentEnd).toBeUndefined();
    }
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "class A {\n  a = 1 /* comment */ ;\n}\n";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast).filter(
      (node) => node.__contentEnd !== undefined,
    );
    for (const node of nodes) {
      // contentEnd must not point inside the comment-trimmed region
      const before = text.slice(node.start, node.__contentEnd);
      expect(before.trimEnd()).toBe(before);
    }
  });
});
