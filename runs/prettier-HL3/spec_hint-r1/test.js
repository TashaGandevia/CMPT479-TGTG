import { describe, it, expect, jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const path = { node: { type, value: "irrelevant" } };
  const textToDoc = jest.fn(async () => "doc");
  const fn = embed(path, {});
  return { fn, textToDoc };
}

async function getOnHtmlBindingRoot(type) {
  const { fn, textToDoc } = getValidator(type);
  await fn(textToDoc);
  return textToDoc.mock.calls[0][1].__onHtmlBindingRoot;
}

describe("validateImportExport (via embed)", () => {
  it("embed returns a function for import and export nodes", () => {
    expect(typeof embed({ node: { type: "import", value: "" } }, {})).toBe(
      "function",
    );
    expect(typeof embed({ node: { type: "export", value: "" } }, {})).toBe(
      "function",
    );
  });

  it("passes the node value, babel parser and a validator callback to textToDoc", async () => {
    const { fn, textToDoc } = getValidator("import");
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    const [text, opts] = textToDoc.mock.calls[0];
    expect(text).toBe("irrelevant");
    expect(opts.parser).toBe("babel");
    expect(typeof opts.__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all body nodes are import/export declarations", async () => {
    const validate = await getOnHtmlBindingRoot("import");
    const ast = {
      program: {
        body: [
          { type: "ImportDeclaration" },
          { type: "ExportDefaultDeclaration" },
          { type: "ExportNamedDeclaration" },
        ],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("does not throw for an empty body", async () => {
    const validate = await getOnHtmlBindingRoot("export");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("throws with 'import' in message when a non import/export node is present", async () => {
    const validate = await getOnHtmlBindingRoot("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws with 'export' in message for export nodes", async () => {
    const validate = await getOnHtmlBindingRoot("export");
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws an Error instance", async () => {
    const validate = await getOnHtmlBindingRoot("export");
    let error;
    try {
      validate({ program: { body: [{ type: "FunctionDeclaration" }] } });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(Error);
  });

  it("throws when ast has no program", async () => {
    const validate = await getOnHtmlBindingRoot("import");
    expect(() => validate({})).toThrow(TypeError);
  });

  it("does not accept similar but different declaration types", async () => {
    const validate = await getOnHtmlBindingRoot("import");
    expect(() =>
      validate({ program: { body: [{ type: "ExportAllDeclaration" }] } }),
    ).toThrow("Unexpected 'import' in MDX.");
  });
});
