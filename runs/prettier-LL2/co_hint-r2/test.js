import { describe, it, expect } from "@jest/globals";
import { parse as babelParse } from "@babel/parser";
import postprocess from "../src/language-js/parse/postprocess/index.js";

function run(text, plugins = ["typescript"]) {
  const ast = babelParse(text, {
    sourceType: "module",
    ranges: true,
    tokens: false,
    plugins,
  });
  const result = postprocess(ast, {
    parser: "babel-ts",
    text,
    originalText: text,
  });
  return result ?? ast;
}

function collect(node, predicate, found = [], seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) {
    return found;
  }
  seen.add(node);
  if (Array.isArray(node)) {
    for (const child of node) {
      collect(child, predicate, found, seen);
    }
    return found;
  }
  if (typeof node.type === "string" && predicate(node)) {
    found.push(node);
  }
  for (const [key, value] of Object.entries(node)) {
    if (
      key === "comments" ||
      key === "leadingComments" ||
      key === "trailingComments" ||
      key === "innerComments" ||
      key === "tokens"
    ) {
      continue;
    }
    collect(value, predicate, found, seen);
  }
  return found;
}

const withContentEnd = (ast) =>
  collect(ast, (node) => node.__contentEnd !== undefined);

const start = (node) => (node.range ? node.range[0] : node.start);
const end = (node) => (node.range ? node.range[1] : node.end);

describe("setContentEnd (via postprocess)", () => {
  it("does not throw and returns an AST for statements ending with semicolons", () => {
    const text = "type A = string;\nconst a = 1;\ndeclare function f(): void;\n";
    expect(() => run(text)).not.toThrow();
    const ast = run(text);
    expect(ast.type).toBe("File");
  });

  it("never sets __contentEnd when the node does not end with a semicolon", () => {
    const text = "type A = string\nconst a = 1\ndeclare function f(): void\n";
    const ast = run(text);
    expect(withContentEnd(ast)).toHaveLength(0);
  });

  it("sets __contentEnd before the semicolon, ignoring whitespace", () => {
    const text = [
      "type A = string   ;",
      "declare function f(): void  ;",
      "declare const x: number ;",
      "interface B { a: string; }",
      "const y = 1 ;",
      "class C { a = 1 ; }",
      "abstract class D { abstract m(): void ; }",
      "",
    ].join("\n");
    const ast = run(text);
    for (const node of withContentEnd(ast)) {
      const contentEnd = node.__contentEnd;
      expect(typeof contentEnd).toBe("number");
      expect(text[end(node) - 1]).toBe(";");
      expect(contentEnd).toBeGreaterThan(start(node));
      expect(contentEnd).toBeLessThanOrEqual(end(node) - 1);
      // only whitespace between content end and the semicolon
      expect(text.slice(contentEnd, end(node) - 1).trim()).toBe("");
      // content does not end with whitespace
      expect(text.slice(start(node), contentEnd)).toBe(
        text.slice(start(node), contentEnd).trimEnd(),
      );
    }
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "type A = string /* c */ ;\ndeclare const x: number /* d */ ;\n";
    const ast = run(text);
    for (const node of withContentEnd(ast)) {
      const contentEnd = node.__contentEnd;
      const before = text.slice(start(node), contentEnd);
      expect(before.endsWith("string") || before.endsWith("number")).toBe(true);
    }
  });

  it("does not modify nodes' own start/end", () => {
    const text = "type A = string ;\n";
    const ast = run(text);
    const alias = ast.program.body[0];
    expect(start(alias)).toBe(0);
    expect(end(alias)).toBe(text.trimEnd().length);
  });

  it("handles empty input", () => {
    const ast = run("");
    expect(withContentEnd(ast)).toHaveLength(0);
  });
});
