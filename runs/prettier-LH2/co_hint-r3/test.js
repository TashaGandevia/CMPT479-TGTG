import { jest } from "@jest/globals";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";

function createPath(children) {
  const path = {
    map: jest.fn((callback, ...names) => {
      expect(names).toEqual(["children"]);
      return children.map((child, index) => callback(path, index, children));
    }),
  };
  return path;
}

describe("printAngularControlFlowBlockParameters", () => {
  it("joins printed children with a semicolon and line inside an indent", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((childPath, index) => `p${index}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["p0", "p1", "p2"])]),
      softline,
    ]);
  });

  it("calls path.map with the print function and the 'children' property", () => {
    const path = createPath(["a"]);
    const print = jest.fn(() => "x");

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("handles a single child without separators", () => {
    const path = createPath(["only"]);
    const print = jest.fn(() => "only-doc");

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["only-doc"])]),
      softline,
    ]);
  });

  it("handles no children", () => {
    const path = createPath([]);
    const print = jest.fn();

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).not.toHaveBeenCalled();
    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("returns an array whose last element is a softline", () => {
    const path = createPath(["a", "b"]);
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      () => "x",
    );

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });
});
