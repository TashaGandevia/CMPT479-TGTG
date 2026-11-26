import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getCallback(type, value = "") {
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

async function getValidator(type, value = "x") {
  const { fn, textToDoc, getCaptured } = getCallback(type, value);
  await fn(textToDoc);
  return getCaptured().opts.__onHtmlBindingRoot;
}

describe("validateImportExport (via embed)", () => {
  it("embed returns a function for import nodes and passes a validator", async () => {
    const { fn, textToDoc, getCaptured } = getCallback(
      "import",
      'import a from "a";',
    );
    expect(typeof fn).toBe("function");
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(getCaptured().text).toBe('import a from "a";');
    expect(getCaptured().opts.parser).toBe("babel");
    expect(typeof getCaptured().opts.__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all body nodes are ImportDeclaration", async () => {
    const validate = await getValidator("import");
    expect(() =>
      validate({
        program: {
          body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
        },
      }),
    ).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportNamedDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for ExportDefaultDeclaration", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportDefaultDeclaration" }] } }),
    ).not.toThrow();
  });

  it("does not throw for a mix of allowed declarations", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({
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

  it("does not throw for empty body", async () => {
    const validate = await getValidator("import");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("throws with the import type in the message for disallowed nodes", async () => {
    const validate = await getValidator("import");
    expect(() =>
      validate({
        program: {
          body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
        },
      }),
    ).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws with the export type in the message for disallowed nodes", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({ program: { body: [{ type: "VariableDeclaration" }] } }),
    ).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws an Error instance", async () => {
    const validate = await getValidator("export");
    expect(() =>
      validate({ program: { body: [{ type: "ExportAllDeclaration" }] } }),
    ).toThrow(Error);
  });

  it("throws if the disallowed node is first", async () => {
    const validate = await getValidator("import");
    expect(() =>
      validate({
        program: {
          body: [{ type: "FunctionDeclaration" }, { type: "ImportDeclaration" }],
        },
      }),
    ).toThrow(/Unexpected 'import' in MDX\./);
  });

  it("throws TypeError if ast has no program", async () => {
    const validate = await getValidator("import");
    expect(() => validate({})).toThrow(TypeError);
  });
});
