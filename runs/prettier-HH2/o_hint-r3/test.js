import prettier from "../src/index.js";

const format = (code, parser = "flow") => prettier.format(code, { parser });

describe("printFlowEnumBody", () => {
  it("prints explicit string type", async () => {
    const out = await format('enum E of string {A = "a", B = "b"}');
    expect(out).toContain("enum E of string {");
    expect(out).toContain('A = "a",');
    expect(out).toContain('B = "b",');
  });

  it("prints explicit number type", async () => {
    const out = await format("enum E of number {A = 1, B = 2}");
    expect(out).toContain("enum E of number {");
    expect(out).toContain("A = 1,");
  });

  it("prints explicit boolean type", async () => {
    const out = await format("enum E of boolean {A = true, B = false}");
    expect(out).toContain("enum E of boolean {");
    expect(out).toContain("A = true,");
  });

  it("always prints type for symbol enums", async () => {
    const out = await format("enum E of symbol {A, B}");
    expect(out).toContain("enum E of symbol {");
    expect(out).toContain("A,");
    expect(out).toContain("B,");
  });

  it("prints empty symbol enum", async () => {
    const out = await format("enum E of symbol {}");
    expect(out.trim()).toBe("enum E of symbol {}");
  });

  it("omits the type when it is not explicit (string members)", async () => {
    const out = await format('enum E {A = "a"}');
    expect(out).not.toContain(" of ");
    expect(out).toContain("enum E {");
  });

  it("omits the type when it is not explicit (no initializers)", async () => {
    const out = await format("enum E {A, B}");
    expect(out).not.toContain(" of ");
    expect(out).toContain("enum E {");
  });

  it("omits the type when it is not explicit (number members)", async () => {
    const out = await format("enum E {A = 1, B = 2}");
    expect(out).not.toContain(" of ");
  });

  it("prints unknown members with explicit type", async () => {
    const out = await format("enum E of number {A = 1, ...}");
    expect(out).toContain("enum E of number {");
    expect(out).toContain("...");
  });

  it("works with declare enum", async () => {
    const out = await format("declare enum E of string {A = 'a'}");
    expect(out).toContain("declare enum E of string {");
  });
});
