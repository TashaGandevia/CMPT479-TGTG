import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({ type: "NumericLiteral", value, ...extra });
const signed = (operator, value, extra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value),
  ...extra,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const opts = (originalText = "") => ({ originalText });

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts("[1,2,3]"))).toBe(true);
  });

  it("returns true for a single numeric element", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), opts("[1]"))).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), opts("[]"))).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, opts())).toBe(false);
    expect(isConciselyPrintedArray({ type: "Identifier", name: "a" }, opts())).toBe(false);
  });

  it("returns false when an element is a hole (null)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null, num(2)]), opts("[1,,2]"))).toBe(false);
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), { type: "Identifier", name: "x" }]), opts("[1, x]")),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "StringLiteral", value: "a" }]), opts("['a']")),
    ).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2), num(3)]), opts("[-1, +2, 3]")),
    ).toBe(true);
  });

  it("rejects unary expressions that are not signs", () => {
    const node = { type: "UnaryExpression", operator: "!", prefix: true, argument: num(1) };
    expect(isConciselyPrintedArray(arr([node]), opts("[!1]"))).toBe(false);
  });

  it("rejects signed numeric whose argument is not numeric", () => {
    const node = {
      type: "UnaryExpression",
      operator: "-",
      prefix: true,
      argument: { type: "Identifier", name: "a" },
    };
    expect(isConciselyPrintedArray(arr([node]), opts("[-a]"))).toBe(false);
  });

  it("rejects signed numeric with a comment on its argument", () => {
    const node = signed("-", 1);
    node.argument.comments = [
      { type: "Block", value: " c ", leading: true, trailing: false, range: [1, 8] },
    ];
    expect(isConciselyPrintedArray(arr([node]), opts("[-/* c */1]"))).toBe(false);
  });

  it("rejects when an element has a trailing line comment on the same line", () => {
    const text = "[1, // c\n 2]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", trailing: true, leading: false, range: [4, 8] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(false);
  });

  it("allows a trailing line comment that is preceded by a newline", () => {
    const text = "[1,\n // c\n 2]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", trailing: true, leading: false, range: [5, 9] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(true);
  });

  it("ignores trailing block comments", () => {
    const text = "[1 /* c */, 2]";
    const first = num(1, {
      comments: [
        { type: "Block", value: " c ", trailing: true, leading: false, range: [3, 10] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(true);
  });

  it("ignores leading line comments", () => {
    const text = "[// c\n1, 2]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", trailing: false, leading: true, range: [1, 5] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(true);
  });

  it("checks every element, not only the first", () => {
    const text = "[1, 2 // c\n]";
    const second = num(2, {
      comments: [
        { type: "Line", value: " c", trailing: true, leading: false, range: [6, 10] },
      ],
    });
    expect(isConciselyPrintedArray(arr([num(1), second]), opts(text))).toBe(false);
  });
});
