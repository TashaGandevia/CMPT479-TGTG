import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1) => ({ type: "NumericLiteral", value });
const signed = (operator = "-", argument = num(1)) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument,
});
const arr = (elements, type = "ArrayExpression") => ({ type, elements });
const lineComment = (start, trailing = true) => ({
  type: "Line",
  value: " c",
  trailing,
  leading: !trailing,
  range: [start, start + 4],
  start,
  end: start + 4,
});
const opts = (originalText = "") => ({ originalText });

describe("isConciselyPrintedArray", () => {
  it("returns true for array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts("[1,2,3]")),
    ).toBe(true);
  });

  it("returns true for tuple expressions", () => {
    expect(
      isConciselyPrintedArray(arr([num(1)], "TupleExpression"), opts("#[1]")),
    ).toBe(true);
  });

  it("returns true for Literal nodes with number values", () => {
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: 5 }]),
        opts("[5]"),
      ),
    ).toBe(true);
  });

  it("returns false for Literal nodes with non-number values", () => {
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: "a" }]),
        opts("['a']"),
      ),
    ).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray({ type: "ObjectExpression", elements: [num()] }, opts()),
    ).toBe(false);
    expect(
      isConciselyPrintedArray({ type: "Identifier", name: "a" }, opts()),
    ).toBe(false);
  });

  it("returns false for empty arrays", () => {
    expect(isConciselyPrintedArray(arr([]), opts("[]"))).toBe(false);
  });

  it("returns false for holes (null elements)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), opts("[1,,]"))).toBe(
      false,
    );
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "Identifier", name: "x" }]),
        opts("[1, x]"),
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([{ type: "StringLiteral", value: "a" }]),
        opts("['a']"),
      ),
    ).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", num(1)), signed("+", num(2)), num(3)]),
        opts("[-1,+2,3]"),
      ),
    ).toBe(true);
  });

  it("rejects unary expressions with other operators or non-numeric arguments", () => {
    expect(
      isConciselyPrintedArray(arr([signed("!", num(1))]), opts("[!1]")),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([signed("-", { type: "Identifier", name: "x" })]),
        opts("[-x]"),
      ),
    ).toBe(false);
  });

  it("rejects signed numeric literal whose argument has comments", () => {
    const argument = num(1);
    argument.comments = [
      { type: "Block", value: "x", leading: true, trailing: false },
    ];
    expect(
      isConciselyPrintedArray(arr([signed("-", argument)]), opts("[-/*x*/1]")),
    ).toBe(false);
  });

  it("allows non-line comments on elements", () => {
    const element = num(1);
    element.comments = [
      {
        type: "Block",
        value: "x",
        trailing: true,
        leading: false,
        range: [3, 8],
        start: 3,
        end: 8,
      },
    ];
    expect(
      isConciselyPrintedArray(arr([element]), opts("[1 /*x*/]")),
    ).toBe(true);
  });

  it("allows leading line comments on elements", () => {
    const element = num(1);
    element.comments = [lineComment(2, false)];
    expect(
      isConciselyPrintedArray(arr([element]), opts("[\n// c\n1]")),
    ).toBe(true);
  });

  it("returns false for trailing line comment on the same line as the element", () => {
    const first = num(1);
    // text: "[1, // c\n2]" ; comment starts at index 4
    first.comments = [lineComment(4)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), opts("[1, // c\n2]")),
    ).toBe(false);
  });

  it("returns true for trailing line comment that is preceded by a newline", () => {
    const first = num(1);
    // text: "[1,\n// c\n2]" ; comment starts at index 4, preceded by newline
    first.comments = [lineComment(4)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), opts("[1,\n// c\n2]")),
    ).toBe(true);
  });

  it("returns true when comments array is empty", () => {
    const element = num(1);
    element.comments = [];
    expect(isConciselyPrintedArray(arr([element]), opts("[1]"))).toBe(true);
  });
});
