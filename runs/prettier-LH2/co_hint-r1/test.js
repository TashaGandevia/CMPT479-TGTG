import { jest } from "@jest/globals";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";

describe("printAngularControlFlowBlockParameters", () => {
  it("calls path.map with the print callback and 'children'", () => {
    const map = jest.fn(() => []);
    const path = { map };
    const print = jest.fn();

    printAngularControlFlowBlockParameters(path, {}, print);

    expect(map).toHaveBeenCalledTimes(1);
    expect(map).toHaveBeenCalledWith(print, "children");
  });

  it("joins printed children with ';' and a line, wrapped in indent and softlines", () => {
    const path = { map: jest.fn(() => ["a", "b", "c"]) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["a", "b", "c"])]),
      softline,
    ]);
  });

  it("returns an array of two elements ending with a softline", () => {
    const path = { map: jest.fn(() => ["x"]) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toBe(softline);
  });

  it("handles a single child without separators", () => {
    const path = { map: jest.fn(() => ["only"]) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
    expect(JSON.stringify(result)).not.toContain('";"');
  });

  it("handles no children", () => {
    const path = { map: jest.fn(() => []) };

    const result = printAngularControlFlowBlockParameters(path, {}, jest.fn());

    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("does not use options", () => {
    const path = { map: jest.fn(() => ["a", "b"]) };

    const r1 = printAngularControlFlowBlockParameters(path, undefined, jest.fn());
    const r2 = printAngularControlFlowBlockParameters(
      path,
      { semi: false },
      jest.fn(),
    );

    expect(r1).toEqual(r2);
  });
});
