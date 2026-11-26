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
  return { result, textToDoc, validate: captured.__onHtmlBindingRoot };
}

describe("validateImportExport (via embed)", () => {
  it("passes options to textToDoc with babel parser and the node value", () => {
    const { result, textToDoc } = getValidator("import");
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe("some value");
    expect(textToDoc.mock.calls[0][1].parser).toBe("babel");
    expect(typeof textToDoc.mock.calls[0][1].__onHtmlBindingRoot).toBe(
      "function",
    );
  });

  it("does not throw when all body nodes are ImportDeclaration", () => {
    const { validate } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("does not throw for export declarations", () => {
    const { validate } = getValidator("export");
    const ast = {
      program: {
        body: [
          { type: "ExportDefaultDeclaration" },
          { type: "ExportNamedDeclaration" },
        ],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("does not throw for an empty body", () => {
    const { validate } = getValidator("import");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("does not throw for a mix of allowed types", () => {
    const { validate } = getValidator("export");
    const ast = {
      program: {
        body: [
          { type: "ImportDeclaration" },
          { type: "ExportNamedDeclaration" },
          { type: "ExportDefaultDeclaration" },
        ],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("throws with 'import' in message when a disallowed node is present", () => {
    const { validate } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws with 'export' in message when a disallowed node is present", () => {
    const { validate } = getValidator("export");
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws an Error instance", () => {
    const { validate } = getValidator("export");
    const ast = { program: { body: [{ type: "ExportAllDeclaration" }] } };
    expect(() => validate(ast)).toThrow(Error);
  });

  it("throws if the disallowed node is first", () => {
    const { validate } = getValidator("import");
    const ast = {
      program: {
        body: [{ type: "FunctionDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => validate(ast)).toThrow(/Unexpected 'import' in MDX\./);
  });

  it("throws a TypeError if ast has no program", () => {
    const { validate } = getValidator("import");
    expect(() => validate({})).toThrow(TypeError);
  });
});
