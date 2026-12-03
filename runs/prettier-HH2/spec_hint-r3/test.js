import { jest } from "@jest/globals";

const printObjectMock = jest.fn();

jest.unstable_mockModule("../src/language-js/print/object.js", () => ({
  printObject: printObjectMock,
}));

const { printFlowEnumBody } = await import("../src/language-js/print/enum.js");

describe("printFlowEnumBody", () => {
  const options = { some: "options" };
  const print = () => {};

  beforeEach(() => {
    printObjectMock.mockReset();
    printObjectMock.mockReturnValue("OBJECT");
  });

  it("prints `of symbol ` for EnumSymbolBody even without explicitType", () => {
    const path = { node: { type: "EnumSymbolBody" } };
    expect(printFlowEnumBody(path, options, print)).toEqual([
      "of symbol ",
      "OBJECT",
    ]);
  });

  it("prints explicit type for EnumStringBody", () => {
    const path = { node: { type: "EnumStringBody", explicitType: true } };
    expect(printFlowEnumBody(path, options, print)).toEqual([
      "of string ",
      "OBJECT",
    ]);
  });

  it("prints explicit type for EnumNumberBody", () => {
    const path = { node: { type: "EnumNumberBody", explicitType: true } };
    expect(printFlowEnumBody(path, options, print)).toEqual([
      "of number ",
      "OBJECT",
    ]);
  });

  it("prints explicit type for EnumBooleanBody", () => {
    const path = { node: { type: "EnumBooleanBody", explicitType: true } };
    expect(printFlowEnumBody(path, options, print)).toEqual([
      "of boolean ",
      "OBJECT",
    ]);
  });

  it("prints explicit type for EnumBigIntBody", () => {
    const path = { node: { type: "EnumBigIntBody", explicitType: true } };
    expect(printFlowEnumBody(path, options, print)).toEqual([
      "of bigint ",
      "OBJECT",
    ]);
  });

  it("prints empty prefix when there is no explicit type", () => {
    const path = { node: { type: "EnumStringBody", explicitType: false } };
    expect(printFlowEnumBody(path, options, print)).toEqual(["", "OBJECT"]);
  });

  it("prints empty prefix when explicitType is undefined", () => {
    const path = { node: { type: "EnumNumberBody" } };
    expect(printFlowEnumBody(path, options, print)).toEqual(["", "OBJECT"]);
  });

  it("delegates to printObject with path, options and print", () => {
    const path = { node: { type: "EnumStringBody", explicitType: true } };
    printFlowEnumBody(path, options, print);
    expect(printObjectMock).toHaveBeenCalledTimes(1);
    expect(printObjectMock).toHaveBeenCalledWith(path, options, print);
  });

  it("returns whatever printObject returns as the second element", () => {
    const sentinel = { type: "group", contents: [] };
    printObjectMock.mockReturnValue(sentinel);
    const path = { node: { type: "EnumBooleanBody" } };
    const result = printFlowEnumBody(path, options, print);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(sentinel);
  });
});
