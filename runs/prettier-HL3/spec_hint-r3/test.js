import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const node = { type, value: "dummy" };
  const path = { node };
  const result = embed(path, {});
  expect(typeof result).toBe("function");

  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return "doc";
  });
  const ret = result(textToDoc);
  return { validate: captured.__onHtmlBindingRoot, textToDoc, ret };
}

const ast = (...types) => ({
  program: { body: types.map((type) => ({ type })) },
});

describe("validateImportExport (via embed)", () => {
  it("passes the callback and babel parser to textToDoc for import", () => {
    const { textToDoc, ret } = getValidator("import");
    expect(ret).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe("dummy");
    expect(textToDoc.mock.calls[0][1].parser).toBe("babel");
    expect(typeof textToDoc.mock.calls[0][1].__onHtmlBindingRoot).toBe(
      "function",
    );
  });

  it("does not throw for ImportDeclaration only", () => {
    const { validate } = getValidator("import");
    expect(() => validate(ast("ImportDeclaration"))).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration", () => {
    const { validate } = getValidator("export");
    expect(() => validate(ast("ExportNamedDeclaration"))).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration", () => {
    const { validate } = getValidator("export");
    expect(() => validate(ast("ExportDefaultDeclaration"))).not.toThrow();
  });

  it("does not throw for a mix of allowed nodes", () => {
    const { validate } = getValidator("import");
    expect(() =>
      validate(
        ast(
          "ImportDeclaration",
          "ExportNamedDeclaration",
          "ExportDefaultDeclaration",
        ),
      ),
    ).not.toThrow();
  });

  it("does not throw for an empty body", () => {
    const { validate } = getValidator("import");
    expect(() => validate(ast())).not.toThrow();
  });

  it("throws for a disallowed node type, mentioning 'import'", () => {
    const { validate } = getValidator("import");
    expect(() => validate(ast("ExpressionStatement"))).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws for a disallowed node type, mentioning 'export'", () => {
    const { validate } = getValidator("export");
    expect(() => validate(ast("VariableDeclaration"))).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws if any one node is invalid among valid ones", () => {
    const { validate } = getValidator("export");
    expect(() =>
      validate(ast("ImportDeclaration", "FunctionDeclaration")),
    ).toThrow(Error);
  });

  it("throws TypeError if ast has no program", () => {
    const { validate } = getValidator("import");
    expect(() => validate({})).toThrow(TypeError);
  });
});
