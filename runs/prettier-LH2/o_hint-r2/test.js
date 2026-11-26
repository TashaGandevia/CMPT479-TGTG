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
  it("wraps joined children in indent with surrounding softlines", () => {
    const path = createPath(["a", "b"]);
    const print = jest.fn((childPath, index) => `printed-${index}`);

    const result = printAngularControlFlowBlockParameters(path, {}, print);

    expect(result).toEqual([
      indent([softline, join([";", line], ["printed-0", "printed-1"])]),
      softline,
    ]);
  });

  it("returns an array of two elements", () => {
    const path = createPath(["x"]);
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      () => "x",
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
    expect(result[0].type).toBe(indent("").type);
  });

  it("calls path.map once with the 'children' property", () => {
    const path = createPath(["a", "b", "c"]);
    const print = jest.fn(() => "p");

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map.mock.calls[0][0]).toBe(print);
    expect(path.map.mock.calls[0][1]).toBe("children");
    expect(print).toHaveBeenCalledTimes(3);
  });

  it("handles a single child without separator", () => {
    const path = createPath(["only"]);
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      () => "only-doc",
    );
    expect(result).toEqual([
      indent([softline, join([";", line], ["only-doc"])]),
      softline,
    ]);
    expect(JSON.stringify(result)).not.toContain('";"');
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

  it("separates multiple children with ';' and line", () => {
    const path = createPath(["a", "b", "c"]);
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      (p, i) => ["d", i],
    );
    const expectedJoined = join(
      [";", line],
      [
        ["d", 0],
        ["d", 1],
        ["d", 2],
      ],
    );
    expect(result[0]).toEqual(indent([softline, expectedJoined]));
  });
});
