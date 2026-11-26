import { jest } from "@jest/globals";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";

function createPath(children) {
  return {
    map: jest.fn((callback, ...names) => {
      expect(names).toEqual(["children"]);
      return children.map((child, index) =>
        callback({ node: child, name: index }, index, children),
      );
    }),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array with an indent group followed by a softline", () => {
    const path = createPath(["a"]);
    const print = jest.fn(() => "a");
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(softline);
  });

  it("maps over the 'children' property of the path", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn((p) => p.node);
    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
    expect(print).toHaveBeenCalledTimes(2);
  });

  it("joins printed children with a semicolon and line", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((p) => p.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["a", "b", "c"])]),
      softline,
    ]);
  });

  it("handles a single child without separator", () => {
    const path = createPath(["only"]);
    const print = jest.fn((p) => p.node);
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
    expect(result).toEqual([
      indent([softline, join([";", line], [])]),
      softline,
    ]);
  });

  it("uses the docs returned by print as-is", () => {
    const docA = { type: "fake", id: 1 };
    const docB = ["x", "y"];
    const docs = [docA, docB];
    const path = createPath([0, 1]);
    const print = jest.fn((p) => docs[p.node]);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], [docA, docB])]),
      softline,
    ]);
  });
});
