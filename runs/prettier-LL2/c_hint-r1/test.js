import * as prettier from "../src/index.js";

const parse = (text, parser = "babel") =>
  prettier.__debug.parse(text, { parser }).ast;

function collect(node, result = [], seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) {
    return result;
  }
  seen.add(node);
  if (Array.isArray(node)) {
    for (const child of node) {
      collect(child, result, seen);
    }
    return result;
  }
  if (typeof node.type === "string" && node.__contentEnd !== undefined) {
    result.push(node);
  }
  for (const key of Object.keys(node)) {
    if (key === "comments" || key === "tokens") {
      continue;
    }
    collect(node[key], result, seen);
  }
  return result;
}

const start = (node) =>
  typeof node.start === "number" ? node.start : node.range[0];
const end = (node) => (typeof node.end === "number" ? node.end : node.range[1]);

function checkInvariants(text, ast) {
  const nodes = collect(ast);
  for (const node of nodes) {
    const contentEnd = node.__contentEnd;
    expect(typeof contentEnd).toBe("number");
    expect(contentEnd).toBeGreaterThanOrEqual(start(node));
    expect(contentEnd).toBeLessThanOrEqual(end(node) - 1);
    // The node must end with a semicolon
    expect(text[end(node) - 1]).toBe(";");
    // Content before contentEnd must not end with whitespace
    const before = text.slice(start(node), contentEnd);
    expect(before).toBe(before.trimEnd());
    // Between contentEnd and the semicolon, only whitespace or comments
    const between = text
      .slice(contentEnd, end(node) - 1)
      .replaceAll(/\/\*[\s\S]*?\*\//g, "")
      .replaceAll(/\/\/.*/g, "");
    expect(between.trim()).toBe("");
  }
  return nodes;
}

describe("setContentEnd (via postprocess)", () => {
  it("sets __contentEnd consistently for nodes ending with a semicolon", () => {
    const texts = [
      "foo() ;\n",
      "foo() /* c */ ;\n",
      "const a = 1 ;\n",
      "const a = 1 /* c */ ;\n",
      "import a from 'a' ;\n",
      "export default 1 ;\n",
      "class A { a = 1 ; }\n",
      "class A { a = 1 /* c */ ; }\n",
    ];
    let total = 0;
    for (const text of texts) {
      const ast = parse(text);
      total += checkInvariants(text, ast).length;
    }
    expect(total).toBeGreaterThan(0);
  });

  it("works for typescript sources", () => {
    const texts = [
      "type A = string /* c */ ;\n",
      "type B = number ;\n",
      "interface X { a: string /* c */ ; }\n",
      "declare const x: number ;\n",
    ];
    for (const text of texts) {
      const ast = parse(text, "typescript");
      checkInvariants(text, ast);
    }
  });

  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    const texts = ["foo()\n", "const a = 1\n", "class A { a = 1\n}\n"];
    for (const text of texts) {
      const ast = parse(text);
      const nodes = collect(ast);
      for (const node of nodes) {
        expect(text[end(node) - 1]).toBe(";");
      }
      expect(nodes).toHaveLength(0);
    }
  });

  it("ignores semicolons that are part of comments", () => {
    const text = "foo() /* ; */ ;\n";
    const ast = parse(text);
    checkInvariants(text, ast);
    const text2 = "const a = 1 // ;\n;\n";
    checkInvariants(text2, parse(text2));
  });

  it("places __contentEnd right after the content when whitespace precedes the semicolon", () => {
    const text = "const a = 1   ;\n";
    const ast = parse(text);
    const nodes = collect(ast);
    for (const node of nodes) {
      expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
    }
  });
});
