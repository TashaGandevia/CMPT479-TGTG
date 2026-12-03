import { jest } from "@jest/globals";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array with indent(softline, joined children) followed by softline", () => {
    const children = [{ id: 1 }, { id: 2 }];
    const path = {
      map: jest.fn((fn, prop) => children.map((c) => fn(c))),
    };
    const print = jest.fn((c) => `child${c.id ?? ""}`);
    const options = {};

    const result = printAngularControlFlowBlockParameters(path, options, print);

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
    expect(result[0]).toEqual(
      indent([softline, join([";", line], ["child1", "child2"])]),
    );
  });

  it("calls path.map with print and 'children'", () => {
    const path = { map: jest.fn(() => []) };
    const print = jest.fn();

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
  });

  it("handles no children", () => {
    const path = { map: jest.fn(() => []) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("handles a single child without separator", () => {
    const path = { map: jest.fn(() => ["only"]) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
  });

  it("does not invoke print directly", () => {
    const path = { map: jest.fn(() => ["a", "b", "c"]) };
    const print = jest.fn();

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(print).not.toHaveBeenCalled();
  });
});
