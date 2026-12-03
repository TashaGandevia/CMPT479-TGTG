import { describe, expect, it } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value) => ({ type: "NumericLiteral", value });
const signed = (operator, value, argument) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: argument ?? num(value),
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const lineComment = (start, trailing = true) => ({
  type: "CommentLine",
  value: " c",
  start,
  end: start + 4,
  range: [start, start + 4],
  trailing,
  leading: !trailing,
});

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options)).toBe(
      true,
    );
  });

  it("returns true for a single numeric element", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), options)).toBe(true);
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
        arr([num(1), { type: "StringLiteral", value: "a" }]),
        options,
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "Identifier", name: "x" }]), options),
    ).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", 1), signed("+", 2), num(3)]),
        options,
      ),
    ).toBe(true);
  });

  it("rejects unary expressions that are not signs", () => {
    expect(
      isConciselyPrintedArray(arr([signed("!", 1)]), options),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([signed("~", 1)]), options),
    ).toBe(false);
  });

  it("rejects signed non-numeric arguments", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", null, { type: "Identifier", name: "x" })]),
        options,
      ),
    ).toBe(false);
  });

  it("returns false when a signed literal's argument has a comment", () => {
    const argument = num(1);
    argument.comments = [
      { type: "CommentBlock", value: "c", leading: true, start: 1, end: 6 },
    ];
    expect(
      isConciselyPrintedArray(arr([signed("-", null, argument)]), options),
    ).toBe(false);
  });

  it("returns true when elements have non-line or non-trailing comments", () => {
    const a = num(1);
    a.comments = [
      {
        type: "CommentBlock",
        value: "c",
        trailing: true,
        start: 3,
        end: 8,
        range: [3, 8],
      },
    ];
    const b = num(2);
    b.comments = [lineComment(10, false)];
    expect(
      isConciselyPrintedArray(arr([a, b]), {
        originalText: "[1, /*c*/ 2]            ",
      }),
    ).toBe(true);
  });

  it("returns false for a trailing line comment on the same line as the element", () => {
    const a = num(1);
    a.comments = [lineComment(4)];
    const text = "[1, // c\n2]";
    expect(isConciselyPrintedArray(arr([a, num(2)]), { originalText: text })).toBe(
      false,
    );
  });

  it("returns true for a trailing line comment that starts on its own line", () => {
    const a = num(1);
    a.comments = [lineComment(4)];
    const text = "[1,\n// c\n2]";
    // comment starts after a newline
    a.comments[0].start = 4;
    a.comments[0].range = [4, 8];
    expect(isConciselyPrintedArray(arr([a, num(2)]), { originalText: text })).toBe(
      true,
    );
  });
});
