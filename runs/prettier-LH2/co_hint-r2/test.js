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
      return children.map((child, index) => callback({ node: child }, index));
    }),
  };
}

describe("printAngularControlFlowBlockParameters", () => {
  it("wraps joined parameters in indent with softlines", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn((p) => `printed-${p.node}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["printed-a", "printed-b"])]),
      softline,
    ]);
  });

  it("calls path.map with print and 'children'", () => {
    const path = createPath(["x"]);
    const print = jest.fn(() => "doc");

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
    expect(print).toHaveBeenCalledTimes(1);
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

  it("handles no parameters", () => {
    const path = createPath([]);
    const print = jest.fn();

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).not.toHaveBeenCalled();
    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("returns an array of two elements ending with softline", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((p) => p.node);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });
});
