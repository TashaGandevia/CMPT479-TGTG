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
    node: { children },
    map: jest.fn((callback, ...names) => {
      expect(names).toEqual(["children"]);
      return children.map((child, index) => callback(path, index, children));
    }),
  };
  return path;
}

describe("printAngularControlFlowBlockParameters", () => {
  it("wraps the joined parameters in an indent followed by a softline", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn(() => "x");

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["x", "x", "x"])]),
      softline,
    ]);
  });

  it("calls path.map with the print function and the 'children' key", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn(() => "x");

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
    expect(print).toHaveBeenCalledTimes(2);
  });

  it("uses the printed output of every child in order", () => {
    const path = createPath(["first", "second"]);
    const print = jest.fn((p, index) => `printed-${index}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["printed-0", "printed-1"])]),
      softline,
    ]);
  });

  it("handles a single parameter without separators", () => {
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

  it("returns an array of two elements ending with a softline", () => {
    const path = createPath(["a"]);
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
