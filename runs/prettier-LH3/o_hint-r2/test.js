import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1) => ({ type: "NumericLiteral", value });
const signed = (operator = "-", argument = num()) => ({
  type: "UnaryExpression",
  operator,
  argument,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const comment = (type, start, trailing = true) => ({
  type,
  value: " c",
  trailing,
  leading: !trailing,
  range: [start, start + 4],
  start,
  end: start + 4,
});

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns true for an array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options),
    ).toBe(true);
  });

  it("accepts ESTree-style Literal numbers", () => {
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: 1 }, { type: "Literal", value: 2 }]),
        options,
      ),
    ).toBe(true);
  });

  it("returns false for Literal non-numbers", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: "a" }]), options),
    ).toBe(false);
  });

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", num(1)), signed("+", num(2)), num(3)]),
        options,
      ),
    ).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options)).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, options),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), options)).toBe(false);
  });

  it("returns false when an element is a hole (null)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null, num(2)]), options)).toBe(
      false,
    );
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "Identifier", name: "a" }]),
        options,
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "StringLiteral", value: "a" }]), options),
    ).toBe(false);
  });

  it("returns false for unary expressions with non-numeric argument or other operators", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", { type: "Identifier", name: "x" })]),
        options,
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([signed("!", num(1))]), options),
    ).toBe(false);
  });

  it("returns false when the argument of a signed number has a comment", () => {
    const argument = num(1);
    argument.comments = [comment("CommentBlock", 1, false)];
    expect(isConciselyPrintedArray(arr([signed("-", argument)]), options)).toBe(
      false,
    );
  });

  it("returns false for a trailing line comment on the same line as the element", () => {
    const text = "[1, // c\n 2]";
    const first = num(1);
    first.comments = [comment("CommentLine", 4)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), { originalText: text }),
    ).toBe(false);
  });

  it("returns true for a trailing line comment that is preceded by a newline", () => {
    const text = "[1,\n// c\n2]";
    const first = num(1);
    first.comments = [comment("CommentLine", 4)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("ignores trailing block comments", () => {
    const text = "[1 /* c */, 2]";
    const first = num(1);
    first.comments = [comment("CommentBlock", 3)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("ignores leading line comments", () => {
    const text = "[// c\n1, 2]";
    const first = num(1);
    first.comments = [comment("CommentLine", 1, false)];
    expect(
      isConciselyPrintedArray(arr([first, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns false if any element among many has a same-line trailing line comment", () => {
    const text = "[1, 2, 3 // c\n]";
    const last = num(3);
    last.comments = [comment("CommentLine", 9)];
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), last]), { originalText: text }),
    ).toBe(false);
  });
});
