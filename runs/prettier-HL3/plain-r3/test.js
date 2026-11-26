import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type, value = "") {
  const path = { node: { type, value } };
  const fn = embed(path, {});
  let captured;
  const textToDoc = jest.fn(async (text, opts) => {
    captured = opts;
    return "doc";
  });
  return { fn, textToDoc, getOptions: () => captured };
}

async function getHook(type) {
  const { fn, textToDoc, getOptions } = getValidator(type, "import a from 'a'");
  await fn(textToDoc);
  return getOptions().__onHtmlBindingRoot;
}

describe("validateImportExport (via embed)", () => {
  it("returns a function for import and export nodes", () => {
    expect(typeof embed({ node: { type: "import", value: "" } }, {})).toBe(
      "function",
    );
    expect(typeof embed({ node: { type: "export", value: "" } }, {})).toBe(
      "function",
    );
  });

  it("calls textToDoc with babel parser and a hook", async () => {
    const { fn, textToDoc, getOptions } = getValidator(
      "import",
      "import a from 'a'",
    );
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe("import a from 'a'");
    expect(getOptions().parser).toBe("babel");
    expect(typeof getOptions().__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all nodes are ImportDeclaration", async () => {
    const hook = await getHook("import");
    expect(() =>
      hook({
        program: {
          body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for export default and named exports", async () => {
    const hook = await getHook("export");
    expect(() =>
      hook({
        program: {
          body: [
            { type: "ExportDefaultDeclaration" },
            { type: "ExportNamedDeclaration" },
          ],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for mixed valid nodes", async () => {
    const hook = await getHook("export");
    expect(() =>
      hook({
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

  it("does not throw for an empty body", async () => {
    const hook = await getHook("import");
    expect(() => hook({ program: { body: [] } })).not.toThrow();
  });

  it("throws for an invalid node with type 'import'", async () => {
    const hook = await getHook("import");
    expect(() =>
      hook({ program: { body: [{ type: "VariableDeclaration" }] } }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws for an invalid node with type 'export'", async () => {
    const hook = await getHook("export");
    expect(() =>
      hook({ program: { body: [{ type: "ExpressionStatement" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws if only one of several nodes is invalid", async () => {
    const hook = await getHook("import");
    expect(() =>
      hook({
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

  it("throws other declaration types such as ExportAllDeclaration", async () => {
    const hook = await getHook("export");
    expect(() =>
      hook({ program: { body: [{ type: "ExportAllDeclaration" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws a TypeError when ast has no program", async () => {
    const hook = await getHook("import");
    expect(() => hook({})).toThrow(TypeError);
  });
});
