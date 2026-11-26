import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const path = { node: { type, value: "irrelevant" } };
  const fn = embed(path, {});
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return "doc";
  });
  const result = fn(textToDoc);
  return { result, textToDoc, getOpts: () => captured };
}

describe("validateImportExport via embed", () => {
  it("passes a __onHtmlBindingRoot callback and babel parser for import", () => {
    const { result, textToDoc, getOpts } = getValidator("import");
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledWith("irrelevant", expect.any(Object));
    expect(getOpts().parser).toBe("babel");
    expect(typeof getOpts().__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all nodes are ImportDeclaration", () => {
    const { getOpts } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).not.toThrow();
  });

  it("does not throw for export default and named export declarations", () => {
    const { getOpts } = getValidator("export");
    const ast = {
      program: {
        body: [
          { type: "ExportDefaultDeclaration" },
          { type: "ExportNamedDeclaration" },
        ],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).not.toThrow();
  });

  it("does not throw for an empty body", () => {
    const { getOpts } = getValidator("export");
    expect(() =>
      getOpts().__onHtmlBindingRoot({ program: { body: [] } }),
    ).not.toThrow();
  });

  it("does not throw for a mix of import and export declarations", () => {
    const { getOpts } = getValidator("import");
    const ast = {
      program: {
        body: [
          { type: "ImportDeclaration" },
          { type: "ExportNamedDeclaration" },
          { type: "ExportDefaultDeclaration" },
        ],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).not.toThrow();
  });

  it("throws with the 'import' type in the message for invalid nodes", () => {
    const { getOpts } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws with the 'export' type in the message for invalid nodes", () => {
    const { getOpts } = getValidator("export");
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws when the only node is invalid", () => {
    const { getOpts } = getValidator("export");
    const ast = { program: { body: [{ type: "ExportAllDeclaration" }] } };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(Error);
  });

  it("throws if the invalid node is first", () => {
    const { getOpts } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "FunctionDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws a TypeError if ast has no program", () => {
    const { getOpts } = getValidator("import");
    expect(() => getOpts().__onHtmlBindingRoot({})).toThrow(TypeError);
  });
});
