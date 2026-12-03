import { describe, it, expect, jest } from "@jest/globals";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";
import { indent, join, line, softline } from "../src/document/index.js";

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of [indent(...), softline]", () => {
    const path = { map: jest.fn(() => []) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });

  it("calls path.map with print and 'children'", () => {
    const print = jest.fn();
    const path = { map: jest.fn(() => []) };
    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
  });

  it("joins printed children with ';' and line inside an indent", () => {
    const printed = ["a", "b", "c"];
    const path = { map: jest.fn(() => printed) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    const expected = [
      indent([softline, join([";", line], printed)]),
      softline,
    ];
    expect(result).toEqual(expected);
  });

  it("handles empty children", () => {
    const path = { map: jest.fn(() => []) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("handles a single child without separator", () => {
    const path = { map: jest.fn(() => ["only"]) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
    expect(result[0].contents[1]).toEqual(["only"]);
  });

  it("does not use options", () => {
    const path = { map: jest.fn(() => ["x"]) };
    const r1 = printAngularControlFlowBlockParameters(path, {}, jest.fn());
    const r2 = printAngularControlFlowBlockParameters(
      path,
      { tabWidth: 8 },
      jest.fn(),
    );
    expect(r1).toEqual(r2);
  });
});
