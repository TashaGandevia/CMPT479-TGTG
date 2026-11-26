import { shouldAddContentEnd } from "../src/language-js/location/index.js";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const CANDIDATE_TYPES = [
  "PropertyDefinition",
  "ClassProperty",
  "ClassPrivateProperty",
  "ClassAccessorProperty",
  "AccessorProperty",
  "TSAbstractPropertyDefinition",
  "TSAbstractAccessorProperty",
  "TSAbstractClassProperty",
  "TypeAlias",
  "DeclareTypeAlias",
  "OpaqueType",
  "DeclareOpaqueType",
  "TSTypeAliasDeclaration",
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
  "ExportDefaultDeclaration",
  "ExpressionStatement",
  "VariableDeclaration",
  "TSDeclareFunction",
  "TSIndexSignature",
  "TSPropertySignature",
  "TSEnumDeclaration",
  "TSImportEqualsDeclaration",
  "TSExportAssignment",
];

const nodeType = CANDIDATE_TYPES.find((type) => {
  try {
    return shouldAddContentEnd({ type });
  } catch {
    return false;
  }
});

function run(text, start, end, comments = []) {
  const node = {
    type: nodeType,
    range: [start, end],
    start,
    end,
  };
  const ast = {
    type: "Program",
    body: [node],
    comments,
    range: [0, text.length],
    start: 0,
    end: text.length,
  };
  const options = { parser: "acorn", text, originalText: text };
  postprocess(ast, options);
  return node;
}

describe("setContentEnd (via postprocess)", () => {
  it("has a node type for which shouldAddContentEnd is true", () => {
    expect(nodeType).toBeDefined();
  });

  it("sets __contentEnd to the position of the semicolon when nothing precedes it", () => {
    const text = "a = 1;";
    const node = run(text, 0, text.length);
    expect(node.__contentEnd).toBe(5);
  });

  it("excludes whitespace before the semicolon", () => {
    const text = "a = 1   ;";
    const node = run(text, 0, text.length);
    expect(node.__contentEnd).toBe(5);
  });

  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    const text = "a = 1";
    const node = run(text, 0, text.length);
    expect(node.__contentEnd).toBeUndefined();
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "a = 1 /* c */;";
    const comments = [
      {
        type: "Block",
        value: " c ",
        range: [6, 13],
        start: 6,
        end: 13,
      },
    ];
    const node = run(text, 0, text.length, comments);
    expect(node.__contentEnd).toBe(5);
  });

  it("works for nodes that start at a non-zero offset", () => {
    const text = "xx a = 1 ;";
    const node = run(text, 3, text.length);
    expect(node.__contentEnd).toBe(8);
  });

  it("does not set __contentEnd for node types that shouldAddContentEnd rejects", () => {
    const text = "a = 1;";
    const node = {
      type: "Identifier",
      name: "a",
      range: [0, text.length],
      start: 0,
      end: text.length,
    };
    const ast = {
      type: "Program",
      body: [node],
      comments: [],
      range: [0, text.length],
      start: 0,
      end: text.length,
    };
    postprocess(ast, { parser: "acorn", text, originalText: text });
    expect(node.__contentEnd).toBeUndefined();
  });
});
