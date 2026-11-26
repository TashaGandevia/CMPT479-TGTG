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
  it("calls path.map with print and 'children'", () => {
    const path = createPath([]);
    const print = jest.fn();
    printAngularControlFlowBlockParameters(path, {}, print);
    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
  });

  it("returns an indented list of parameters followed by a softline", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn((p) => p.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["a", "b", "c"])]),
      softline,
    ]);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });

  it("handles a single parameter without separators", () => {
    const path = createPath(["only"]);
    const print = jest.fn((p) => p.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([indent([softline, ["only"]]), softline]);
  });

  it("handles no children", () => {
    const path = createPath([]);
    const print = jest.fn();
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).not.toHaveBeenCalled();
    expect(result).toEqual([indent([softline, []]), softline]);
  });

  it("uses ';' and line as separators between parameters", () => {
    const path = createPath(["x", "y"]);
    const print = jest.fn((p) => p.node);
    const result = printAngularControlFlowBlockParameters(path, {}, print);

    const indentDoc = result[0];
    expect(indentDoc.type).toBe("indent");
    const [firstSoftline, joined] = indentDoc.contents;
    expect(firstSoftline).toBe(softline);
    expect(joined).toEqual(["x", ";", line, "y"]);
  });
});
