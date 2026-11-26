import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({
  type: "NumericLiteral",
  value,
  ...extra,
});
const signed = (operator, value, extra = {}, argExtra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value, argExtra),
  ...extra,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const options = (originalText = "") => ({ originalText });

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options()),
    ).toBe(true);
  });

  it("returns true for a single numeric element", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), options())).toBe(true);
  });

  it("returns true for ESTree-style numeric Literal nodes", () => {
    const el = { type: "Literal", value: 5 };
    expect(isConciselyPrintedArray(arr([el]), options())).toBe(true);
  });

  it("returns false for string Literal nodes", () => {
    const el = { type: "Literal", value: "a" };
    expect(isConciselyPrintedArray(arr([el]), options())).toBe(false);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options())).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray(
        { type: "ObjectExpression", elements: [num(1)] },
        options(),
      ),
    ).toBe(false);
    expect(isConciselyPrintedArray({ type: "Identifier" }, options())).toBe(
      false,
    );
  });

  it("returns false when an element is a hole (null)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), options())).toBe(false);
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "Identifier", name: "x" }]),
        options(),
      ),
    ).toBe(false);
  });

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", 1), signed("+", 2), num(3)]),
        options(),
      ),
    ).toBe(true);
  });

  it("returns false for unary operators that are not signs", () => {
    expect(isConciselyPrintedArray(arr([signed("!", 1)]), options())).toBe(
      false,
    );
  });

  it("returns false for a signed numeric whose argument has a comment", () => {
    const el = signed("-", 1, {}, {
      comments: [
        { type: "CommentBlock", value: "c", leading: true, trailing: false },
      ],
    });
    expect(isConciselyPrintedArray(arr([el]), options())).toBe(false);
  });

  it("returns false for a unary on a non-numeric argument", () => {
    const el = {
      type: "UnaryExpression",
      operator: "-",
      prefix: true,
      argument: { type: "Identifier", name: "x" },
    };
    expect(isConciselyPrintedArray(arr([el]), options())).toBe(false);
  });

  it("returns false for a trailing line comment on the same line", () => {
    const text = "[1, // c\n2]";
    const comment = {
      type: "CommentLine",
      value: " c",
      leading: false,
      trailing: true,
      start: 4,
      end: 8,
      range: [4, 8],
    };
    const first = num(1, { comments: [comment] });
    expect(isConciselyPrintedArray(arr([first, num(2)]), options(text))).toBe(
      false,
    );
  });

  it("returns true for a trailing line comment that starts on its own line", () => {
    const text = "[1,\n// c\n2]";
    const comment = {
      type: "CommentLine",
      value: " c",
      leading: false,
      trailing: true,
      start: 4,
      end: 8,
      range: [4, 8],
    };
    const first = num(1, { comments: [comment] });
    expect(isConciselyPrintedArray(arr([first, num(2)]), options(text))).toBe(
      true,
    );
  });

  it("returns true for a trailing block comment", () => {
    const text = "[1 /* c */, 2]";
    const comment = {
      type: "CommentBlock",
      value: " c ",
      leading: false,
      trailing: true,
      start: 3,
      end: 10,
      range: [3, 10],
    };
    const first = num(1, { comments: [comment] });
    expect(isConciselyPrintedArray(arr([first, num(2)]), options(text))).toBe(
      true,
    );
  });

  it("returns true for a leading line comment", () => {
    const text = "[// c\n1, 2]";
    const comment = {
      type: "CommentLine",
      value: " c",
      leading: true,
      trailing: false,
      start: 1,
      end: 5,
      range: [1, 5],
    };
    const first = num(1, { comments: [comment] });
    expect(isConciselyPrintedArray(arr([first, num(2)]), options(text))).toBe(
      true,
    );
  });

  it("returns false if any element has a same-line trailing line comment", () => {
    const text = "[1, 2 // c\n]";
    const comment = {
      type: "CommentLine",
      value: " c",
      leading: false,
      trailing: true,
      start: 6,
      end: 10,
      range: [6, 10],
    };
    const second = num(2, { comments: [comment] });
    expect(isConciselyPrintedArray(arr([num(1), second]), options(text))).toBe(
      false,
    );
  });
});
