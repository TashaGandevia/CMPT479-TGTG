import { locStart } from "../src/language-js/location/index.js";
import * as babelModule from "../src/language-js/parse/babel.js";

const babelParser = babelModule.babel ?? babelModule.parsers?.babel;

function parse(text) {
  return babelParser.parse(text, { parser: "babel", text });
}

function collectContentEndNodes(root) {
  const result = [];
  const seen = new Set();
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
    if (typeof value.type === "string" && value.__contentEnd !== undefined) {
      result.push(value);
    }
    for (const key of Object.keys(value)) {
      if (key === "comments" || key === "tokens") {
        continue;
      }
      walk(value[key]);
    }
  };
  walk(root);
  return result;
}

describe("setContentEnd (via postprocess)", () => {
  it("sets __contentEnd before whitespace preceding the semicolon", () => {
    const text = "class A { a = 1   ; }";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
      expect(node.__contentEnd).toBeGreaterThan(locStart(node));
    }
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "class A { a = 1 /* c */ ; }";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
    }
  });

  it("is not confused by a semicolon inside a comment", () => {
    const text = "class A { a = 1 /* ; */; }";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
    }
  });

  it("sets __contentEnd right at the semicolon when nothing precedes it", () => {
    const text = "class A { a = 1; }";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.__contentEnd).toBe(text.indexOf(";"));
    }
  });

  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    const text = "class A { a = 1\n b = 2 }";
    const ast = parse(text);
    expect(collectContentEndNodes(ast)).toHaveLength(0);
  });

  it("only sets __contentEnd on nodes whose text ends with a semicolon", () => {
    const text = "class A { a = 1 /* x */ ;\n b = 2;\n c = 3 }\nfoo() /* y */ ;\n";
    const ast = parse(text);
    const nodes = collectContentEndNodes(ast);
    for (const node of nodes) {
      const end = node.range?.[1] ?? node.end;
      expect(text[end - 1]).toBe(";");
      expect(node.__contentEnd).toBeLessThan(end);
      expect(text[node.__contentEnd - 1]).not.toMatch(/\s/);
    }
  });
});
