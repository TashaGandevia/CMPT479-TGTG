import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1) => ({ type: "NumericLiteral", value });
const signed = (operator = "-", argument = num()) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const lineComment = (text, trailing = true) => {
  const start = text.indexOf("//");
  return {
    type: "Line",
    value: " c",
    trailing,
    leading: !trailing,
    start,
    end: text.indexOf("\n", start) === -1 ? text.length : text.indexOf("\n", start),
  };
};

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns true for array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options)).toBe(true);
  });

  it("returns true for ESTree-style numeric Literal", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: 1 }]), options),
    ).toBe(true);
  });

  it("returns false for non-numeric Literal", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: "a" }]), options),
    ).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(isConciselyPrintedArray({ type: "ObjectExpression", elements: [num()] }, options)).toBe(false);
    expect(isConciselyPrintedArray({ type: "TupleTypeAnnotation", elements: [num()] }, options)).toBe(false);
  });

  it("returns false for empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options)).toBe(false);
  });

  it("returns false for holes", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), options)).toBe(false);
  });

  it("returns false if any element is not numeric", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), { type: "Identifier", name: "a" }]), options),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "StringLiteral", value: "a" }]), options),
    ).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    expect(isConciselyPrintedArray(arr([signed("-"), signed("+"), num()]), options)).toBe(true);
  });

  it("rejects other unary expressions", () => {
    expect(isConciselyPrintedArray(arr([signed("!")]), options)).toBe(false);
    expect(
      isConciselyPrintedArray(arr([signed("-", { type: "Identifier", name: "x" })]), options),
    ).toBe(false);
  });

  it("rejects signed numeric literal whose argument has a comment", () => {
    const argument = num();
    argument.comments = [{ type: "Block", value: "x", leading: true }];
    expect(isConciselyPrintedArray(arr([signed("-", argument)]), options)).toBe(false);
  });

  it("rejects trailing line comment on the same line as the element", () => {
    const text = "[1, // c\n 2]";
    const element = num(1);
    element.comments = [lineComment(text)];
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(false);
  });

  it("accepts trailing line comment that starts on its own line", () => {
    const text = "[1,\n // c\n 2]";
    const element = num(1);
    element.comments = [lineComment(text)];
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("accepts trailing block comment on same line", () => {
    const text = "[1 /* c */, 2]";
    const element = num(1);
    element.comments = [
      { type: "Block", value: " c ", trailing: true, start: 3, end: 10 },
    ];
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("accepts leading line comment on same line", () => {
    const text = "[// c\n 1]";
    const element = num(1);
    element.comments = [lineComment(text, false)];
    expect(
      isConciselyPrintedArray(arr([element]), { originalText: text }),
    ).toBe(true);
  });
});
