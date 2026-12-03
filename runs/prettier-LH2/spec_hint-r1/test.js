import { jest } from "@jest/globals";
import { printAngularControlFlowBlockParameters } from "../src/language-html/print/angular-control-flow-block.js";
import {
  indent,
  join,
  line,
  softline,
} from "../src/document/index.js";

describe("printAngularControlFlowBlockParameters", () => {
  it("returns an array of [indent(...), softline]", () => {
    const path = { map: jest.fn(() => []) };
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      jest.fn(),
    );
    expect(Array.isArray(result)).toBe(true);
    expect(result).toHaveLength(2);
    expect(result[1]).toEqual(softline);
  });

  it("calls path.map with print and 'children'", () => {
    const path = { map: jest.fn(() => []) };
    const print = jest.fn();
    printAngularControlFlowBlockParameters(path, {}, print);
    expect(path.map).toHaveBeenCalledTimes(1);
    expect(path.map).toHaveBeenCalledWith(print, "children");
  });

  it("joins printed children with ';' and line inside an indent", () => {
    const printed = ["a", "b", "c"];
    const path = { map: jest.fn(() => printed) };
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      jest.fn(),
    );
    const expected = [
      indent([softline, join([";", line], printed)]),
      softline,
    ];
    expect(result).toEqual(expected);
  });

  it("handles empty children", () => {
    const path = { map: jest.fn(() => []) };
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      jest.fn(),
    );
    expect(result).toEqual([indent([softline, join([";", line], [])]), softline]);
  });

  it("handles a single child without separator", () => {
    const path = { map: jest.fn(() => ["only"]) };
    const result = printAngularControlFlowBlockParameters(
      path,
      {},
      jest.fn(),
    );
    expect(result).toEqual([
      indent([softline, join([";", line], ["only"])]),
      softline,
    ]);
  });

  it("works with the real path.map semantic via a fake path", () => {
    const children = [{ v: 1 }, { v: 2 }];
    const path = {
      map: (fn, key) => {
        expect(key).toBe("children");
        return children.map((c) => fn(c));
      },
    };
    const print = (child) => `p${child.v}`;
    const result = printAngularControlFlowBlockParameters(path, {}, print);
    expect(result).toEqual([
      indent([softline, join([";", line], ["p1", "p2"])]),
      softline,
    ]);
  });
});
