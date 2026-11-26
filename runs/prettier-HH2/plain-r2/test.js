import prettier from "../src/index.js";

const format = (code, parser = "flow") =>
  prettier.format(code, { parser });

describe("printFlowEnumBody", () => {
  for (const parser of ["flow", "babel-flow"]) {
    describe(`parser: ${parser}`, () => {
      it("does not print an `of` clause when there is no explicit type", async () => {
        const output = await format("enum E {A, B}", parser);
        expect(output).toBe("enum E {\n  A,\n  B,\n}\n");
      });

      it("prints `of string` for an explicit string enum", async () => {
        const output = await format('enum E of string {A = "a", B = "b"}', parser);
        expect(output).toBe('enum E of string {\n  A = "a",\n  B = "b",\n}\n');
      });

      it("prints `of number` for an explicit number enum", async () => {
        const output = await format("enum E of number {A = 1, B = 2}", parser);
        expect(output).toBe("enum E of number {\n  A = 1,\n  B = 2,\n}\n");
      });

      it("prints `of boolean` for an explicit boolean enum", async () => {
        const output = await format("enum E of boolean {A = true, B = false}", parser);
        expect(output).toBe(
          "enum E of boolean {\n  A = true,\n  B = false,\n}\n",
        );
      });

      it("prints `of symbol` for a symbol enum", async () => {
        const output = await format("enum E of symbol {A, B}", parser);
        expect(output).toBe("enum E of symbol {\n  A,\n  B,\n}\n");
      });

      it("prints an explicit type on an empty body", async () => {
        const output = await format("enum E of string {}", parser);
        expect(output).toBe("enum E of string {}\n");
      });

      it("prints an empty body without a type", async () => {
        const output = await format("enum E {}", parser);
        expect(output).toBe("enum E {}\n");
      });
    });
  }

  it("keeps the `of` clause for exported enums", async () => {
    const output = await format("export enum E of string {A = 'a'}");
    expect(output).toBe('export enum E of string {\n  A = "a",\n}\n');
  });

  it("keeps the `of` clause for declared enums", async () => {
    const output = await format("declare enum E of number {A = 1}");
    expect(output).toContain("enum E of number {");
    expect(output).toContain("A = 1,");
  });

  it("keeps unknown members marker together with the explicit type", async () => {
    const output = await format("enum E of string {A = 'a', ...}");
    expect(output).toContain("enum E of string {");
    expect(output).toContain("...");
  });
});
