import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getCallback(type, value = "import a from 'a';") {
  const path = { node: { type, value } };
  const options = {};
  const fn = embed(path, options);
  let captured;
  const textToDoc = jest.fn(async (text, opts) => {
    captured = { text, opts };
    return "doc";
  });
  return { fn, textToDoc, getCaptured: () => captured };
}

async function getValidator(type) {
  const { fn, textToDoc, getCaptured } = getCallback(type);
  await fn(textToDoc);
  return getCaptured().opts.__onHtmlBindingRoot;
}

describe("validateImportExport (via embed)", () => {
  it("passes a validator callback to textToDoc for import nodes", async () => {
    const { fn, textToDoc, getCaptured } = getCallback("import", "import a from 'a';");
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(getCaptured().text).toBe("import a from 'a';");
    expect(getCaptured().opts.parser).toBe("babel");
    expect(typeof getCaptured().opts.__onHtmlBindingRoot).toBe("function");
  });

  it("passes a validator callback for export nodes", async () => {
    const { fn, textToDoc, getCaptured } = getCallback("export", "export const a = 1;");
    await fn(textToDoc);
    expect(typeof getCaptured().opts.__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all body nodes are ImportDeclaration", async () => {
    const validate = await getValidator("import");
    expect(() =>
      validate({
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ImportDeclaration" },
          ],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration and ExportNamedDeclaration", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({
        program: {
          body: [
            { type: "ExportDefaultDeclaration" },
            { type: "ExportNamedDeclaration" },
          ],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for an empty body", async () => {
    const validate = await getValidator("import");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("throws for an unexpected node type, mentioning 'import'", async () => {
    const validate = await getValidator("import");
    expect(() =>
      validate({
        program: {
          body: [
            { type: "ImportDeclaration" },
            { type: "ExpressionStatement" },
          ],
        },
      }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws for an unexpected node type, mentioning 'export'", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({
        program: { body: [{ type: "VariableDeclaration" }] },
      }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws when the unexpected node comes first", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({
        program: {
          body: [{ type: "FunctionDeclaration" }, { type: "ExportNamedDeclaration" }],
        },
      }),
    ).toThrow(Error);
  });

  it("throws a TypeError if the ast has no program", async () => {
    const validate = await getValidator("import");
    expect(() => validate({})).toThrow(TypeError);
  });

  it("propagates validation errors through the embed callback when textToDoc invokes the hook", async () => {
    const { fn } = getCallback("import");
    const textToDoc = async (text, opts) => {
      opts.__onHtmlBindingRoot({
        program: { body: [{ type: "ExpressionStatement" }] },
      });
      return "doc";
    };
    await expect(fn(textToDoc)).rejects.toThrow("Unexpected 'import' in MDX.");
  });
});
