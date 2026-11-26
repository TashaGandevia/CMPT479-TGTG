import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type, value = "") {
  const path = { node: { type, value } };
  const options = {};
  const fn = embed(path, options);
  let captured;
  const textToDoc = jest.fn(async (text, opts) => {
    captured = opts;
    return "doc";
  });
  return { fn, textToDoc, getOpts: () => captured };
}

describe("validateImportExport (via embed)", () => {
  it("returns a function for import nodes and uses the babel parser", async () => {
    const { fn, textToDoc, getOpts } = getValidator(
      "import",
      'import a from "a"',
    );
    expect(typeof fn).toBe("function");
    const result = await fn(textToDoc);
    expect(result).toBe("doc");
    expect(textToDoc).toHaveBeenCalledTimes(1);
    expect(textToDoc.mock.calls[0][0]).toBe('import a from "a"');
    expect(getOpts().parser).toBe("babel");
    expect(typeof getOpts().__onHtmlBindingRoot).toBe("function");
  });

  it("does not throw when all body nodes are ImportDeclaration", async () => {
    const { fn, textToDoc, getOpts } = getValidator("import");
    await fn(textToDoc);
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).not.toThrow();
  });

  it("does not throw for export default and named export declarations", async () => {
    const { fn, textToDoc, getOpts } = getValidator("export");
    await fn(textToDoc);
    const ast = {
      program: {
        body: [
          { type: "ExportDefaultDeclaration" },
          { type: "ExportNamedDeclaration" },
          { type: "ImportDeclaration" },
        ],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).not.toThrow();
  });

  it("does not throw for an empty body", async () => {
    const { fn, textToDoc, getOpts } = getValidator("export");
    await fn(textToDoc);
    expect(() =>
      getOpts().__onHtmlBindingRoot({ program: { body: [] } }),
    ).not.toThrow();
  });

  it("throws with the 'import' type in the message when a node is invalid", async () => {
    const { fn, textToDoc, getOpts } = getValidator("import");
    await fn(textToDoc);
    const ast = {
      program: {
        body: [{ type: "ImportDeclaration" }, { type: "ExpressionStatement" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'import' in MDX.",
    );
  });

  it("throws with the 'export' type in the message when a node is invalid", async () => {
    const { fn, textToDoc, getOpts } = getValidator("export");
    await fn(textToDoc);
    const ast = {
      program: { body: [{ type: "VariableDeclaration" }] },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(
      "Unexpected 'export' in MDX.",
    );
  });

  it("throws an Error instance", async () => {
    const { fn, textToDoc, getOpts } = getValidator("export");
    await fn(textToDoc);
    let error;
    try {
      getOpts().__onHtmlBindingRoot({
        program: { body: [{ type: "FunctionDeclaration" }] },
      });
    } catch (error_) {
      error = error_;
    }
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe("Unexpected 'export' in MDX.");
  });

  it("throws when the invalid node is first", async () => {
    const { fn, textToDoc, getOpts } = getValidator("import");
    await fn(textToDoc);
    const ast = {
      program: {
        body: [{ type: "ExpressionStatement" }, { type: "ImportDeclaration" }],
      },
    };
    expect(() => getOpts().__onHtmlBindingRoot(ast)).toThrow(/Unexpected/);
  });

  it("propagates the validation error through the textToDoc callback", async () => {
    const { fn } = getValidator("import");
    const textToDoc = async (text, opts) => {
      opts.__onHtmlBindingRoot({
        program: { body: [{ type: "ExpressionStatement" }] },
      });
    };
    await expect(fn(textToDoc)).rejects.toThrow("Unexpected 'import' in MDX.");
  });
});
