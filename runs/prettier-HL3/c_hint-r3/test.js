import { describe, it, expect, jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getCallback(type, value = "x") {
  const path = { node: { type, value } };
  const fn = embed(path, {});
  expect(typeof fn).toBe("function");
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return "doc";
  });
  const result = fn(textToDoc);
  return { result, textToDoc, validate: captured.__onHtmlBindingRoot };
}

describe("validateImportExport via embed", () => {
  it("passes value and babel parser to textToDoc for import", () => {
    const { result, textToDoc, validate } = getCallback(
      "import",
      'import a from "a"',
    );
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe('import a from "a"');
    expect(textToDoc.mock.calls[0][1].parser).toBe("babel");
    expect(typeof validate).toBe("function");
  });

  it("does not throw for ImportDeclaration nodes", () => {
    const { validate } = getCallback("import");
    expect(() =>
      validate({ program: { body: [{ type: "ImportDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration nodes", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportDefaultDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration nodes", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportNamedDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for a mix of valid nodes", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate({
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ExportNamedDeclaration" },
            { type: "ExportDefaultDeclaration" },
          ],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for an empty body", () => {
    const { validate } = getCallback("import");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("throws with 'export' type for invalid nodes", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExpressionStatement" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws with 'import' type for invalid nodes", () => {
    const { validate } = getCallback("import");
    expect(() =>
      validate({ program: { body: [{ type: "VariableDeclaration" }] } }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws when only one of several nodes is invalid", () => {
    const { validate } = getCallback("import");
    expect(() =>
      validate({
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ExpressionStatement" },
            { type: "ExportNamedDeclaration" },
          ],
        },
      }),
    ).toThrow(Error);
  });

  it("throws for ExportAllDeclaration, which is not allowed", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportAllDeclaration" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws TypeError if ast has no program", () => {
    const { validate } = getCallback("import");
    expect(() => validate({})).toThrow(TypeError);
  });
});
