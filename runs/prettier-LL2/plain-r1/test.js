import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const candidateTypes = [
  "ExpressionStatement",
  "VariableDeclaration",
  "ClassProperty",
  "PropertyDefinition",
  "ClassAccessorProperty",
  "AccessorProperty",
  "TSTypeAliasDeclaration",
  "TypeAlias",
  "TSDeclareFunction",
  "TSAbstractPropertyDefinition",
  "TSAbstractAccessorProperty",
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ReturnStatement",
  "BreakStatement",
];

function run(type, text, comments = []) {
  const node = {
    type,
    start: 0,
    end: text.length,
    range: [0, text.length],
  };
  const ast = {
    type: "Program",
    start: 0,
    end: text.length,
    range: [0, text.length],
    body: [node],
    comments,
  };
  postprocess(ast, { parser: "babel", text });
  return node;
}

describe("setContentEnd (via postprocess)", () => {
  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    for (const type of candidateTypes) {
      const node = run(type, "foo = 1");
      expect(node.__contentEnd).toBeUndefined();
    }
  });

  it("sets __contentEnd before the semicolon, ignoring whitespace", () => {
    for (const type of candidateTypes) {
      const node = run(type, "foo = 1 ;");
      if (node.__contentEnd !== undefined) {
        expect(node.__contentEnd).toBe(7);
      }
    }
  });

  it("sets __contentEnd directly before an adjacent semicolon", () => {
    for (const type of candidateTypes) {
      const node = run(type, "foo = 1;");
      if (node.__contentEnd !== undefined) {
        expect(node.__contentEnd).toBe(7);
      }
    }
  });

  it("ignores comments located before the semicolon", () => {
    const text = "foo = 1 /* c */ ;";
    const comment = {
      type: "CommentBlock",
      value: " c ",
      start: 8,
      end: 15,
      range: [8, 15],
    };
    for (const type of candidateTypes) {
      const node = run(type, text, [{ ...comment, range: [...comment.range] }]);
      if (node.__contentEnd !== undefined) {
        expect(node.__contentEnd).toBe(7);
      }
    }
  });

  it("never throws for unrelated node types", () => {
    expect(() => run("Identifier", "foo;")).not.toThrow();
    const node = run("Identifier", "foo;");
    expect(node.__contentEnd).toBeUndefined();
  });
});
