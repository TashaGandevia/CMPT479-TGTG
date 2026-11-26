import prettier from "../src/index.js";

async function parseAst(text, parser = "typescript") {
  const { ast } = await prettier.__debug.parse(text, { parser });
  return { ast, text };
}

function collectNodes(root) {
  const result = [];
  const seen = new Set();
  const visit = (value) => {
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
    if (typeof value.type === "string") {
      result.push(value);
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "comments" || key === "tokens" || key === "parent") {
        continue;
      }
      visit(child);
    }
  };
  visit(root);
  return result;
}

const withContentEnd = (ast) =>
  collectNodes(ast).filter((node) => node.__contentEnd !== undefined);

describe("setContentEnd (via postprocess)", () => {
  it("does not throw for nodes ending with a semicolon", async () => {
    await expect(parseAst("type A = string;")).resolves.toBeDefined();
    await expect(parseAst("type A = string ;  // c")).resolves.toBeDefined();
  });

  it("sets __contentEnd at or before the semicolon when whitespace precedes it", async () => {
    const { ast, text } = await parseAst("type A = string   ;\n");
    for (const node of withContentEnd(ast)) {
      expect(typeof node.__contentEnd).toBe("number");
      // content end must not be trailing whitespace
      expect(text[node.__contentEnd - 1]).not.toMatch(/\s/);
      // and must be followed by whitespace or the semicolon
      expect(text.slice(node.__contentEnd)).toMatch(/^\s*;/);
    }
  });

  it("ignores comments located before the semicolon", async () => {
    const { ast, text } = await parseAst("type A = string /* c */ ;\n");
    for (const node of withContentEnd(ast)) {
      expect(text.slice(node.__contentEnd)).toMatch(/^\s*;/);
      expect(text[node.__contentEnd - 1]).not.toMatch(/\s/);
    }
  });

  it("does not set __contentEnd when the node does not end with a semicolon", async () => {
    const { ast } = await parseAst("type A = string\ntype B = number\n");
    expect(withContentEnd(ast)).toHaveLength(0);
  });

  it("does not set __contentEnd on nodes rejected by shouldAddContentEnd", async () => {
    const { ast } = await parseAst("foo();\nconst a = 1;\n", "babel");
    for (const node of collectNodes(ast)) {
      if (node.type === "CallExpression" || node.type === "NumericLiteral") {
        expect(node.__contentEnd).toBeUndefined();
      }
    }
  });

  it("is consistent with the node start", async () => {
    const { ast } = await parseAst("type A = string ;\ntype B = number;\n");
    for (const node of withContentEnd(ast)) {
      expect(node.__contentEnd).toBeGreaterThanOrEqual(node.range[0]);
      expect(node.__contentEnd).toBeLessThanOrEqual(node.range[1]);
    }
  });
});
