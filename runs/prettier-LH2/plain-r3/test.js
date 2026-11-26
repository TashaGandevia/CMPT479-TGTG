import { jest } from "@jest/globals";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";

function createPath(mapResult) {
  return {
    map: jest.fn(() => mapResult),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of an indent and a trailing softline", () => {
    const path = createPath(["a", "b"]);
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(softline);
  });

  it("maps over the 'children' property using the print callback", () => {
    const path = createPath(["a"]);
    const print = jest.fn();
    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
  });

  it("joins printed children with a semicolon and line inside an indent", () => {
    const path = createPath(["a", "b", "c"]);
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["a", "b", "c"])]),
      softline,
    ]);
  });

  it("handles a single child without separators", () => {
    const path = createPath(["only"]);
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
  });

  it("handles no children", () => {
    const path = createPath([]);
    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], [])]),
      softline,
    ]);
  });

  it("uses the values produced by path.map via the real callback flow", () => {
    const children = ["x", "y"];
    const path = {
      map: jest.fn((callback, property) =>
        children.map((child, index) => callback(path, index, children)),
      ),
    };
    const print = jest.fn((childPath, index) => `doc${index}`);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).toHaveBeenCalledTimes(2);
    expect(result).toEqual([
      indent([softline, join([";", line], ["doc0", "doc1"])]),
      softline,
    ]);
  });
});
