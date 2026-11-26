import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({ type: "NumericLiteral", value, ...extra });
const signed = (operator, value, extra = {}, argExtra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value, argExtra),
  ...extra,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const opts = (originalText = "") => ({ originalText });

const lineComment = (start, extra = {}) => ({
  type: "CommentLine",
  value: " c",
  trailing: true,
  leading: false,
  start,
  end: start + 4,
  range: [start, start + 4],
  ...extra,
});

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts("[1,2,3]")),
    ).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), opts("[]"))).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray(
        { type: "ObjectExpression", elements: [num(1)] },
        opts(),
      ),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), opts())).toBe(false);
  });

  it("returns false when an element is not a number", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "Identifier", name: "a" }]),
        opts(),
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([{ type: "StringLiteral", value: "a" }]),
        opts(),
      ),
    ).toBe(false);
  });

  it("returns false for array holes", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), opts())).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2), num(3)]), opts()),
    ).toBe(true);
  });

  it("rejects unsigned-operator unary expressions such as !1", () => {
    expect(
      isConciselyPrintedArray(arr([signed("!", 1)]), opts()),
    ).toBe(false);
  });

  it("rejects signed numeric literal whose argument has a comment", () => {
    const el = signed("-", 1, {}, {
      comments: [{ type: "CommentBlock", value: "x", leading: true }],
    });
    expect(isConciselyPrintedArray(arr([el]), opts())).toBe(false);
  });

  it("rejects a trailing line comment on the same line as the element", () => {
    const text = "[1, // c\n 2]";
    const el = num(1, { comments: [lineComment(4)] });
    expect(isConciselyPrintedArray(arr([el, num(2)]), opts(text))).toBe(false);
  });

  it("allows a trailing line comment that is preceded by a newline", () => {
    const text = "[1,\n// c\n2]";
    const el = num(1, { comments: [lineComment(4)] });
    expect(isConciselyPrintedArray(arr([el, num(2)]), opts(text))).toBe(true);
  });

  it("allows block comments and leading comments", () => {
    const text = "[/* a */ 1, 2 /* b */]";
    const a = num(1, {
      comments: [
        { type: "CommentBlock", value: " a ", leading: true, trailing: false, start: 1, range: [1, 8] },
      ],
    });
    const b = num(2, {
      comments: [
        { type: "CommentBlock", value: " b ", leading: false, trailing: true, start: 13, range: [13, 20] },
      ],
    });
    expect(isConciselyPrintedArray(arr([a, b]), opts(text))).toBe(true);
  });

  it("ignores leading line comments", () => {
    const text = "[// c\n1]";
    const el = num(1, {
      comments: [lineComment(1, { leading: true, trailing: false })],
    });
    expect(isConciselyPrintedArray(arr([el]), opts(text))).toBe(true);
  });
});
