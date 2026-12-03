import { jest } from "@jest/globals";
import embed from "../src/language-markdown/embed.js";

function getValidator(type) {
  const node = { type, value: "dummy" };
  const path = { node };
  const options = {};
  const fn = embed(path, options);
  let captured;
  const textToDoc = jest.fn((text, opts) => {
    captured = opts;
    return Promise.resolve("doc");
  });
  return {
    run: async () => {
      const result = await fn(textToDoc);
      return result;
    },
    textToDoc,
    getHook: () => captured.__onHtmlBindingRoot,
  };
}

describe("validateImportExport (via embed)", () => {
  for (const type of ["import", "export"]) {
    describe(`node type ${type}`, () => {
      it("passes a hook and babel parser to textToDoc", async () => {
        const v = getValidator(type);
        const result = await v.run();
        expect(result).toBe("doc");
        expect(v.textToDoc).toHaveBeenCalledTimes(1);
        const [text, opts] = v.textToDoc.mock.calls[0];
        expect(text).toBe("dummy");
        expect(opts.parser).toBe("babel");
        expect(typeof opts.__onHtmlBindingRoot).toBe("function");
      });

      it("does not throw for an empty body", async () => {
        const v = getValidator(type);
        await v.run();
        expect(() =>
          v.getHook()({ program: { body: [] } }),
        ).not.toThrow();
      });

      it("does not throw for import/export declarations", async () => {
        const v = getValidator(type);
        await v.run();
        expect(() =>
          v.getHook()({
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

      it("throws for other node types with the node type in message", async () => {
        const v = getValidator(type);
        await v.run();
        expect(() =>
          v.getHook()({
            program: {
              body: [
                { type: "ImportDeclaration" },
                { type: "ExpressionStatement" },
              ],
            },
          }),
        ).toThrow(`Unexpected '${type}' in MDX.`);
      });

      it("throws when ExportAllDeclaration is present", async () => {
        const v = getValidator(type);
        await v.run();
        expect(() =>
          v.getHook()({ program: { body: [{ type: "ExportAllDeclaration" }] } }),
        ).toThrow(Error);
      });

      it("throws when ast has no program", async () => {
        const v = getValidator(type);
        await v.run();
        expect(() => v.getHook()({})).toThrow(TypeError);
      });

      it("returns undefined when valid", async () => {
        const v = getValidator(type);
        await v.run();
        expect(
          v.getHook()({ program: { body: [{ type: "ImportDeclaration" }] } }),
        ).toBeUndefined();
      });
    });
  }
});
