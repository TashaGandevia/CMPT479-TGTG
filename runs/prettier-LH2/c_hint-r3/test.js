import { jest } from "@jest/globals";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";

describe("printAngularControlFlowBlockParameters", () => {
  it("calls path.map with print and 'children'", () => {
    const print = jest.fn();
    const path = { map: jest.fn(() => []) };
    printAngularControlFlowBlockParameters(path, {}, print);
    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
  });

  it("joins printed children with ';' and line inside an indent, followed by a softline", () => {
    const printed = ["a", "b", "c"];
    const path = { map: jest.fn(() => printed) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], printed)]),
      softline,
    ]);
  });

  it("returns an array of two elements", () => {
    const path = { map: jest.fn(() => ["x"]) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });

  it("handles a single child without separator", () => {
    const path = { map: jest.fn(() => ["only"]) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());
    expect(result).toEqual([indent([softline, join([";", line], ["only"])]), softline]);
  });

  it("handles no children", () => {
    const path = { map: jest.fn(() => []) };
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());
    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("uses the docs produced by the print callback via path.map", () => {
    const print = jest.fn((p) => `printed:${p}`);
    const children = ["one", "two"];
    const path = {
      map: jest.fn((cb) => children.map((c) => cb(c))),
    };
    const result = printAngularControlFlowBlockParameters(path, {}, print);
    expect(print).toHaveBeenCalledTimes(2);
    expect(result).toEqual([
      indent([softline, join([";", line], ["printed:one", "printed:two"])]),
      softline,
    ]);
  });
});
