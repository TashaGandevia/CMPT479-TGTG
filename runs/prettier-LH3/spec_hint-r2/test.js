import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1) => ({ type: "NumericLiteral", value });
const signed = (operator = "-", value = 1) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value),
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const lineComment = (start, extra = {}) => ({
  type: "CommentLine",
  value: " c",
  start,
  end: start + 4,
  range: [start, start + 4],
  leading: false,
  trailing: true,
  ...extra,
});
const opts = (originalText = "") => ({ originalText });

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts("[1,2,3]"))).toBe(true);
  });

  it("returns true for a single-element numeric array", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), opts("[1]"))).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), opts("[]"))).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, opts())).toBe(false);
    expect(isConciselyPrintedArray(num(1), opts())).toBe(false);
  });

  it("returns false when the array contains a hole", () => {
    expect(isConciselyPrintedArray(arr([num(1), null, num(2)]), opts("[1,,2]"))).toBe(false);
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), { type: "StringLiteral", value: "a" }]), opts("[1,'a']")),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([num(1), { type: "Identifier", name: "x" }]), opts("[1,x]")),
    ).toBe(false);
  });

  it("accepts ESTree Literal nodes with number values", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: 1 }, { type: "Literal", value: 2 }]), opts("[1,2]")),
    ).toBe(true);
  });

  it("rejects ESTree Literal nodes with non-number values", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: "a" }]), opts("['a']")),
    ).toBe(false);
  });

  it("returns true for signed numeric literals", () => {
    expect(isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2), num(3)]), opts("[-1,+2,3]"))).toBe(true);
  });

  it("returns false for unary expressions with non-numeric argument", () => {
    const el = { type: "UnaryExpression", operator: "-", prefix: true, argument: { type: "Identifier", name: "x" } };
    expect(isConciselyPrintedArray(arr([el]), opts("[-x]"))).toBe(false);
  });

  it("returns false for unsupported unary operators", () => {
    const el = { ...signed("!", 1) };
    expect(isConciselyPrintedArray(arr([el]), opts("[!1]"))).toBe(false);
  });

  it("returns false when a signed numeric's argument has a comment", () => {
    const el = signed("-", 1);
    el.argument.comments = [
      { type: "CommentBlock", value: "c", leading: true, trailing: false, start: 1, range: [1, 6] },
    ];
    expect(isConciselyPrintedArray(arr([el]), opts("[-/*c*/1]"))).toBe(false);
  });

  it("returns false when an element has a trailing line comment on the same line", () => {
    const element = num(1);
    element.comments = [lineComment(4)];
    expect(isConciselyPrintedArray(arr([element, num(2)]), opts("[1, // c\n2]"))).toBe(false);
  });

  it("returns true when the trailing line comment is on its own line", () => {
    const element = num(1);
    element.comments = [lineComment(5)];
    expect(isConciselyPrintedArray(arr([element, num(2)]), opts("[1,\n// c\n2]"))).toBe(true);
  });

  it("ignores trailing block comments", () => {
    const element = num(1);
    element.comments = [
      { type: "CommentBlock", value: "c", leading: false, trailing: true, start: 4, range: [4, 9] },
    ];
    expect(isConciselyPrintedArray(arr([element]), opts("[1, /*c*/]"))).toBe(true);
  });

  it("ignores leading line comments", () => {
    const element = num(1);
    element.comments = [lineComment(1, { leading: true, trailing: false })];
    expect(isConciselyPrintedArray(arr([element]), opts("[// c\n1]"))).toBe(true);
  });
});
