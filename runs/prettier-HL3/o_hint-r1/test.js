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

async function getValidator(type, value = "") {
  const { fn, textToDoc, getCaptured } = getCallback(type, value);
  await fn(textToDoc);
  const { opts, text } = getCaptured();
  return { validate: opts.__onHtmlBindingRoot, opts, text, textToDoc };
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

  it("passes the node value to textToDoc with the babel parser", async () => {
    const { opts, text, textToDoc } = await getValidator(
      "import",
      'import a from "a";',
    );
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(text).toBe('import a from "a";');
    expect(opts.parser).toBe("babel");
    expect(typeof opts.__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all body nodes are ImportDeclaration", async () => {
    const { validate } = await getValidator("import");
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("does not throw for ExportNamedDeclaration and ExportDefaultDeclaration", async () => {
    const { validate } = await getValidator("export");
    const ast = {
      program: {
        body: [
          { type: "ExportNamedDeclaration" },
          { type: "ExportDefaultDeclaration" },
        ],
      },
    };
    expect(() => validate(ast)).not.toThrow();
  });

  it("does not throw for an empty body", async () => {
    const { validate } = await getValidator("export");
    expect(() => validate({ program: { body: [] } })).not.toThrow();
  });

  it("does not throw for a mix of allowed types", async () => {
    const { validate } = await getValidator("import");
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

  it("throws with the 'export' type in the message for disallowed nodes", async () => {
    const { validate } = await getValidator("export");
    const ast = {
      program: {
        body: [{ type: "ExportNamedDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'export' in MDX.");
  });

  it("throws with the 'import' type in the message for disallowed nodes", async () => {
    const { validate } = await getValidator("import");
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => validate(ast)).toThrow("Unexpected 'import' in MDX.");
  });

  it("throws an Error instance", async () => {
    const { validate } = await getValidator("import");
    const ast = { program: { body: [{ type: "ExportAllDeclaration" }] } };
    expect(() => validate(ast)).toThrow(Error);
  });

  it("throws if the disallowed node is first", async () => {
    const { validate } = await getValidator("import");
    const ast = {
      program: {
        body: [{ type: "FunctionDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => validate(ast)).toThrow(/Unexpected 'import' in MDX\./);
  });

  it("throws if ast has no program (destructuring fails)", async () => {
    const { validate } = await getValidator("import");
    expect(() => validate({})).toThrow();
  });
});
