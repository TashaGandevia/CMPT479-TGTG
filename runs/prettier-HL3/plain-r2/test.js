import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type, value = "") {
  const path = { node: { type, value } };
  const fn = embed(path, {});
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return Promise.resolve("doc");
  });
  return { fn, textToDoc, getOptions: () => captured };
}

function run(type) {
  const { fn, textToDoc, getOptions } = getValidator(type, "import a from 'a'");
  fn(textToDoc);
  return getOptions().__onHtmlBindingRoot;
}

describe("validateImportExport (via embed)", () => {
  it("embed returns a function for import nodes and passes babel parser", () => {
    const { fn, textToDoc, getOptions } = getValidator(
      "import",
      "import a from 'a'",
    );
    expect(typeof fn).toBe("function");
    fn(textToDoc);
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe("import a from 'a'");
    expect(getOptions().parser).toBe("babel");
    expect(typeof getOptions().__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw for ImportDeclaration only", () => {
    const cb = run("import");
    expect(() =>
      cb({ program: { body: [{ type: "ImportDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration", () => {
    const cb = run("export");
    expect(() =>
      cb({ program: { body: [{ type: "ExportDefaultDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration", () => {
    const cb = run("export");
    expect(() =>
      cb({ program: { body: [{ type: "ExportNamedDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for mixed valid nodes", () => {
    const cb = run("export");
    expect(() =>
      cb({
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

  it("does not throw for empty body", () => {
    const cb = run("import");
    expect(() => cb({ program: { body: [] } })).not.toThrow();
  });

  it("throws for an invalid node type, with 'import' in the message", () => {
    const cb = run("import");
    expect(() =>
      cb({ program: { body: [{ type: "ExpressionStatement" }] } }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws for an invalid node type, with 'export' in the message", () => {
    const cb = run("export");
    expect(() =>
      cb({ program: { body: [{ type: "VariableDeclaration" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws if any one node is invalid among valid ones", () => {
    const cb = run("export");
    expect(() =>
      cb({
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

  it("throws when the program body is missing", () => {
    const cb = run("import");
    expect(() => cb({ program: {} })).toThrow();
  });
});
