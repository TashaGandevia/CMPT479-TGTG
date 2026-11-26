import { jest } from "@jest/globals";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";

function createPath(children) {
  return {
    map: jest.fn((callback, ...names) => {
      expect(names).toEqual(["children"]);
      return children.map((child, index) =>
        callback({ node: child }, index, children),
      );
    }),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of an indent group and a trailing softline", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn((childPath) => childPath.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(softline);
  });

  it("joins printed children with a semicolon and line inside an indent", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((childPath) => childPath.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["a", "b", "c"])]),
      softline,
    ]);
  });

  it("calls path.map with print and the 'children' property", () => {
    const path = createPath(["x"]);
    const print = jest.fn((childPath) => childPath.node);
    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("handles a single child without separators", () => {
    const path = createPath(["only"]);
    const print = jest.fn((childPath) => childPath.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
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

  it("preserves the order of printed children", () => {
    const path = createPath(["first", "second", "third"]);
    const calls = [];
    const print = jest.fn((childPath) => {
      calls.push(childPath.node);
      return childPath.node.toUpperCase();
    });
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(calls).toEqual(["first", "second", "third"]);
    expect(result).toEqual([
      indent([softline, join([";", line], ["FIRST", "SECOND", "THIRD"])]),
      softline,
    ]);
  });
});
