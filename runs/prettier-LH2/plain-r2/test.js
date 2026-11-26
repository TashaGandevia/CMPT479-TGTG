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
      return children.map((child, index) => callback(child, index));
    }),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of an indented group of parameters followed by a softline", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn((child) => `printed-${child}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(softline);
    expect(result).toEqual([
      indent([
        softline,
        join([";", line], ["printed-a", "printed-b"]),
      ]),
      softline,
    ]);
  });

  it("calls path.map with print and the 'children' property", () => {
    const path = createPath(["x"]);
    const print = jest.fn(() => "x");

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
  });

  it("handles a single parameter without separators", () => {
    const path = createPath(["only"]);
    const print = jest.fn((child) => child);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it("handles no parameters", () => {
    const path = createPath([]);
    const print = jest.fn();

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).not.toHaveBeenCalled();
    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("separates multiple parameters with ';' and line", () => {
    const path = createPath([1, 2, 3]);
    const print = jest.fn((child) => `p${child}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).toHaveBeenCalledTimes(3);
    expect(result).toEqual([
      indent([
        softline,
        join([";", line], ["p1", "p2", "p3"]),
      ]),
      softline,
    ]);
  });
});
