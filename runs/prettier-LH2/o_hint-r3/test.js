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
      return children.map((child, index) => callback(child, index, children));
    }),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of [indent(...), softline]", () => {
    const path = createPath(["a"]);
    const print = jest.fn((child) => child);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });

  it("joins printed children with ';' and line, inside an indent starting with softline", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((child) => `printed-${child}`);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([
        softline,
        join([";", line], ["printed-a", "printed-b", "printed-c"]),
      ]),
      softline,
    ]);
  });

  it("calls path.map with 'children' and invokes print for each child", () => {
    const path = createPath(["x", "y"]);
    const print = jest.fn((child) => child);
    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
    expect(print).toHaveBeenCalledTimes(2);
    expect(print.mock.calls[0][0]).toBe("x");
    expect(print.mock.calls[1][0]).toBe("y");
  });

  it("handles a single child without separators", () => {
    const path = createPath(["only"]);
    const print = jest.fn((child) => child);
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
});
