import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const path = { node: { type, value: "some value" } };
  const options = {};
  const fn = embed(path, options);
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return Promise.resolve("doc");
  });
  return { fn, textToDoc, getOpts: () => captured };
}

async function getHook(type) {
  const { fn, textToDoc, getOpts } = getValidator(type);
  await fn(textToDoc);
  return { hook: getOpts().__onHtmlBindingRoot, textToDoc };
}

describe("validateImportExport (via embed)", () => {
  it("passes babel parser and hook for import nodes", async () => {
    const { fn, textToDoc } = getValidator("import");
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    const [text, opts] = textToDoc.mock.calls[0];
    expect(text).toBe("some value");
    expect(opts.parser).toBe("babel");
    expect(typeof opts.__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when body contains only import/export declarations", async () => {
    const { hook } = await getHook("import");
    expect(() =>
      hook({
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ExportDefaultDeclaration" },
            { type: "ExportNamedDeclaration" },
          ],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for an empty body", async () => {
    const { hook } = await getHook("export");
    expect(() => hook({ program: { body: [] } })).not.toThrow();
  });

  it("throws for an unexpected node type with 'import' in message", async () => {
    const { hook } = await getHook("import");
    expect(() =>
      hook({
        program: {
          body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
        },
      }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws for an unexpected node type with 'export' in message", async () => {
    const { hook } = await getHook("export");
    expect(() =>
      hook({ program: { body: [{ type: "VariableDeclaration" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws when the invalid node is first", async () => {
    const { hook } = await getHook("export");
    expect(() =>
      hook({
        program: {
          body: [{ type: "FunctionDeclaration" }, { type: "ExportNamedDeclaration" }],
        },
      }),
    ).toThrow(Error);
  });

  it("throws TypeError if ast has no program", async () => {
    const { hook } = await getHook("import");
    expect(() => hook({})).toThrow(TypeError);
  });
});
