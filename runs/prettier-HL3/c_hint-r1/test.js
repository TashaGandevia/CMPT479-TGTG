import { describe, it, expect, jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getCallback(type, value = "x") {
  const path = { node: { type, value } };
  const fn = embed(path, {});
  expect(typeof fn).toBe("function");
  const textToDoc = jest.fn(() => "DOC");
  const result = fn(textToDoc);
  expect(result).toBe("DOC");
  expect(textToDoc).toHaveBeenCalledTimes(1);
  const [text, opts] = textToDoc.mock.calls[0];
  return { text, opts, validate: opts.__onHtmlBindingRoot };
}

const astOf = (...types) => ({ program: { body: types.map((type) => ({ type })) } });

describe("validateImportExport (via embed)", () => {
  it("passes the node value and babel parser to textToDoc for import", () => {
    const { text, opts, validate } = getCallback("import", "import a from 'a'");
    expect(text).toBe("import a from 'a'");
    expect(opts.parser).toBe("babel");
    expect(typeof validate).toBe("function");
  });

  it("does not throw for an empty body", () => {
    const { validate } = getCallback("import");
    expect(() => validate(astOf())).not.toThrow();
  });

  it("does not throw for ImportDeclaration nodes", () => {
    const { validate } = getCallback("import");
    expect(() => validate(astOf("ImportDeclaration"))).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration nodes", () => {
    const { validate } = getCallback("export");
    expect(() => validate(astOf("ExportDefaultDeclaration"))).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration nodes", () => {
    const { validate } = getCallback("export");
    expect(() => validate(astOf("ExportNamedDeclaration"))).not.toThrow();
  });

  it("does not throw for a mix of allowed nodes", () => {
    const { validate } = getCallback("export");
    expect(() =>
      validate(
        astOf(
          "ImportDeclaration",
          "ExportDefaultDeclaration",
          "ExportNamedDeclaration",
        ),
      ),
    ).not.toThrow();
  });

  it("throws for a disallowed node type with 'export' in the message", () => {
    const { validate } = getCallback("export");
    expect(() => validate(astOf("ExpressionStatement"))).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws with 'import' in the message for import nodes", () => {
    const { validate } = getCallback("import");
    expect(() => validate(astOf("VariableDeclaration"))).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws when one disallowed node is mixed with allowed ones", () => {
    const { validate } = getCallback("import");
    expect(() =>
      validate(astOf("ImportDeclaration", "FunctionDeclaration")),
    ).toThrow(Error);
  });

  it("throws for ExportAllDeclaration (not in the allowed list)", () => {
    const { validate } = getCallback("export");
    expect(() => validate(astOf("ExportAllDeclaration"))).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws TypeError if the ast has no program", () => {
    const { validate } = getCallback("import");
    expect(() => validate({})).toThrow(TypeError);
  });
});
