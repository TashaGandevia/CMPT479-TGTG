import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1) => ({ type: "NumericLiteral", value });
const signed = (operator, value = 1, argument) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: argument ?? num(value),
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const opts = (originalText = "") => ({ originalText });

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts())).toBe(
      true,
    );
  });

  it("returns true for a single numeric element", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), opts())).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), opts())).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, opts()),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), opts())).toBe(false);
  });

  it("returns false for holes in the array", () => {
    expect(isConciselyPrintedArray(arr([num(1), null, num(2)]), opts())).toBe(
      false,
    );
  });

  it("returns false for non-numeric elements", () => {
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

  it("accepts signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2), num(3)]), opts()),
    ).toBe(true);
  });

  it("rejects unary expressions that are not signs", () => {
    expect(isConciselyPrintedArray(arr([signed("!", 1)]), opts())).toBe(false);
  });

  it("rejects signed non-numeric arguments", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", 0, { type: "Identifier", name: "x" })]),
        opts(),
      ),
    ).toBe(false);
  });

  it("rejects signed numeric literal whose argument has a comment", () => {
    const argument = num(1);
    argument.comments = [
      { type: "CommentBlock", value: "c", leading: true, trailing: false },
    ];
    expect(
      isConciselyPrintedArray(arr([signed("-", 1, argument)]), opts()),
    ).toBe(false);
  });

  it("allows a leading comment on an element", () => {
    const el = num(1);
    el.comments = [
      {
        type: "CommentBlock",
        value: "c",
        leading: true,
        trailing: false,
        start: 1,
        end: 6,
        range: [1, 6],
      },
    ];
    expect(isConciselyPrintedArray(arr([el]), opts("[/*c*/ 1]"))).toBe(true);
  });

  it("allows a trailing block comment", () => {
    const el = num(1);
    el.comments = [
      {
        type: "CommentBlock",
        value: "c",
        leading: false,
        trailing: true,
        start: 3,
        end: 8,
        range: [3, 8],
      },
    ];
    expect(isConciselyPrintedArray(arr([el, num(2)]), opts("[1 /*c*/, 2]"))).toBe(
      true,
    );
  });

  it("rejects a trailing line comment on the same line as the element", () => {
    const el = num(1);
    el.comments = [
      {
        type: "CommentLine",
        value: " c",
        leading: false,
        trailing: true,
        start: 4,
        end: 8,
        range: [4, 8],
      },
    ];
    const text = "[1, // c\n 2]";
    expect(isConciselyPrintedArray(arr([el, num(2)]), opts(text))).toBe(false);
  });

  it("allows a trailing line comment that starts on its own line", () => {
    const el = num(1);
    el.comments = [
      {
        type: "CommentLine",
        value: " c",
        leading: false,
        trailing: true,
        start: 5,
        end: 9,
        range: [5, 9],
      },
    ];
    const text = "[1,\n// c\n2]";
    expect(isConciselyPrintedArray(arr([el, num(2)]), opts(text))).toBe(true);
  });
});
