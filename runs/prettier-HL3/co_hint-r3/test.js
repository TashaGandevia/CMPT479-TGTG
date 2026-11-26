import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const path = { node: { type, value: "some value" } };
  const options = {};
  const fn = embed(path, options);
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return "doc";
  });
  const result = fn(textToDoc);
  return { result, textToDoc, getOptions: () => captured };
}

describe("validateImportExport via embed", () => {
  it("passes a callback as __onHtmlBindingRoot with babel parser for import", () => {
    const { result, textToDoc, getOptions } = getValidator("import");
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe("some value");
    expect(getOptions().parser).toBe("babel");
    expect(typeof getOptions().__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all nodes are import/export declarations", () => {
    for (const type of ["import", "export"]) {
      const { getOptions } = getValidator(type);
      const ast = {
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ExportDefaultDeclaration" },
            { type: "ExportNamedDeclaration" },
          ],
        },
      };
      expect(() => getOptions().__onHtmlBindingRoot(ast)).not.toThrow();
    }
  });

  it("does not throw for an empty body", () => {
    const { getOptions } = getValidator("import");
    expect(() =>
      getOptions().__onHtmlBindingRoot({ program: { body: [] } }),
    ).not.toThrow();
  });

  it("throws with 'import' in the message for invalid nodes in an import", () => {
    const { getOptions } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => getOptions().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws with 'export' in the message for invalid nodes in an export", () => {
    const { getOptions } = getValidator("export");
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => getOptions().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws if a single node is not an allowed type", () => {
    const { getOptions } = getValidator("export");
    const ast = {
      program: { body: [{ type: "ExportAllDeclaration" }] },
    };
    expect(() => getOptions().__onHtmlBindingRoot(ast)).toThrow(Error);
  });
});
