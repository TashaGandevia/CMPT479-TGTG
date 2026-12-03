import * as prettier from "../src/index.js";

async function parseAst(text, parser = "babel") {
  const { ast } = await prettier.__debug.parse(text, { parser });
  return ast;
}

function collectContentEndNodes(root) {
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
    if (Object.prototype.hasOwnProperty.call(value, "__contentEnd")) {
      result.push(value);
    }
    for (const key of Object.keys(value)) {
      if (key === "tokens" || key === "parent") {
        continue;
      }
      visit(value[key]);
    }
  };
  visit(root);
  return result;
}

function nodeStart(node) {
  return node.range ? node.range[0] : node.start;
}

function nodeEnd(node) {
  return node.range ? node.range[1] : node.end;
}

const samples = [
  "class A { a = 1 ; }",
  "class A { a = 1; }",
  "class A { a = 1   /* c */ ; }",
  "class A { a = 1 // c\n ; }",
  "class A { static b = 2;\n c = 3 ;\n}",
  "class A { a; b }",
];

describe("setContentEnd (via postprocess)", () => {
  for (const parser of ["babel", "typescript"]) {
    describe(`parser: ${parser}`, () => {
      for (const text of samples) {
        it(`sets a consistent __contentEnd for ${JSON.stringify(text)}`, async () => {
          const ast = await parseAst(text, parser);
          const nodes = collectContentEndNodes(ast);

          for (const node of nodes) {
            const contentEnd = node.__contentEnd;
            expect(typeof contentEnd).toBe("number");
            expect(contentEnd).toBeGreaterThanOrEqual(nodeStart(node));
            expect(contentEnd).toBeLessThan(nodeEnd(node) + 1);

            // Content never ends with trailing whitespace
            if (contentEnd > nodeStart(node)) {
              expect(text[contentEnd - 1]).not.toMatch(/\s/);
            }

            // The node's text ends with the semicolon (only set in that case)
            expect(text[nodeEnd(node) - 1]).toBe(";");

            // Everything between content end and the final semicolon
            // is whitespace or comment text
            const between = text.slice(contentEnd, nodeEnd(node) - 1);
            const withoutComments = between
              .replaceAll(/\/\*[\s\S]*?\*\//g, "")
              .replaceAll(/\/\/[^\n]*/g, "");
            expect(withoutComments.trim()).toBe("");
          }
        });
      }

      it("does not set __contentEnd when the node does not end with a semicolon", async () => {
        const text = "class A { a = 1 }";
        const ast = await parseAst(text, parser);
        for (const node of collectContentEndNodes(ast)) {
          expect(text[nodeEnd(node) - 1]).toBe(";");
        }
      });

      it("excludes whitespace before the semicolon from content end", async () => {
        const text = "class A { a = 1   ; }";
        const ast = await parseAst(text, parser);
        for (const node of collectContentEndNodes(ast)) {
          const semicolonIndex = text.indexOf(";");
          if (nodeEnd(node) === semicolonIndex + 1) {
            expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
          }
        }
      });

      it("ignores comments located before the semicolon", async () => {
        const text = "class A { a = 1 /* c */ ; }";
        const ast = await parseAst(text, parser);
        for (const node of collectContentEndNodes(ast)) {
          const semicolonIndex = text.indexOf(";");
          if (nodeEnd(node) === semicolonIndex + 1) {
            expect(node.__contentEnd).toBe(text.indexOf("1") + 1);
          }
        }
      });
    });
  }

  it("does not throw for code without any semicolons", async () => {
    await expect(parseAst("const a = 1\nfoo()\n")).resolves.toBeDefined();
  });
});
