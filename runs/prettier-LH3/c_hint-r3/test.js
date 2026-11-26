import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value) => ({ type: "NumericLiteral", value });
const signed = (operator, value, argument) => ({
  type: "UnaryExpression",
  operator,
  argument: argument ?? num(value),
});
const array = (...elements) => ({ type: "ArrayExpression", elements });
const lineComment = (start, extra = {}) => ({
  type: "CommentLine",
  value: " c",
  range: [start, start + 4],
  trailing: true,
  leading: false,
  ...extra,
});

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns true for arrays of numeric literals", () => {
    expect(isConciselyPrintedArray(array(num(1), num(2), num(3)), options)).toBe(
      true,
    );
  });

  it("returns true for a Literal node with a number value", () => {
    const node = array({ type: "Literal", value: 1 });
    expect(isConciselyPrintedArray(node, options)).toBe(true);
  });

  it("returns true for signed numeric literals", () => {
    const node = array(signed("-", 1), signed("+", 2), num(3));
    expect(isConciselyPrintedArray(node, options)).toBe(true);
  });

  it("returns false for non-array nodes", () => {
    expect(isConciselyPrintedArray(num(1), options)).toBe(false);
    expect(
      isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, options),
    ).toBe(false);
  });

  it("returns false for empty arrays", () => {
    expect(isConciselyPrintedArray(array(), options)).toBe(false);
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(
        array(num(1), { type: "StringLiteral", value: "a" }),
        options,
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(array(num(1), { type: "Identifier", name: "x" }), options),
    ).toBe(false);
  });

  it("returns false for holes", () => {
    expect(isConciselyPrintedArray(array(num(1), null), options)).toBe(false);
  });

  it("returns false for unary expressions with unsupported operators", () => {
    expect(isConciselyPrintedArray(array(signed("!", 1)), options)).toBe(false);
    expect(isConciselyPrintedArray(array(signed("~", 1)), options)).toBe(false);
  });

  it("returns false for signed numbers with non-numeric argument", () => {
    const node = array(signed("-", 0, { type: "Identifier", name: "x" }));
    expect(isConciselyPrintedArray(node, options)).toBe(false);
  });

  it("returns false when the argument of a signed number has a comment", () => {
    const argument = num(1);
    argument.comments = [
      { type: "CommentBlock", value: "x", leading: true, trailing: false, range: [1, 6] },
    ];
    const node = array(signed("-", 1, argument));
    expect(isConciselyPrintedArray(node, { originalText: "[-/*x*/1]" })).toBe(false);
  });

  it("returns false for a trailing line comment on the same line", () => {
    const element = num(1);
    element.comments = [lineComment(4)];
    const node = array(element, num(2));
    expect(
      isConciselyPrintedArray(node, { originalText: "[1, // c\n2]" }),
    ).toBe(false);
  });

  it("returns true for a trailing line comment that is preceded by a newline", () => {
    const element = num(1);
    element.comments = [lineComment(4)];
    const node = array(element, num(2));
    expect(
      isConciselyPrintedArray(node, { originalText: "[1,\n// c\n2]" }),
    ).toBe(true);
  });

  it("returns true for trailing block comments", () => {
    const element = num(1);
    element.comments = [
      {
        type: "CommentBlock",
        value: " c ",
        range: [4, 11],
        trailing: true,
        leading: false,
      },
    ];
    const node = array(element, num(2));
    expect(
      isConciselyPrintedArray(node, { originalText: "[1, /* c */ 2]" }),
    ).toBe(true);
  });

  it("returns true for leading line comments", () => {
    const element = num(2);
    element.comments = [lineComment(4, { leading: true, trailing: false })];
    const node = array(num(1), element);
    expect(
      isConciselyPrintedArray(node, { originalText: "[1, // c\n2]" }),
    ).toBe(true);
  });

  it("returns false if any one element has a same-line trailing line comment", () => {
    const bad = num(2);
    bad.comments = [lineComment(7)];
    const node = array(num(1), bad, num(3));
    expect(
      isConciselyPrintedArray(node, { originalText: "[1, 2, // c\n3]" }),
    ).toBe(false);
  });
});
