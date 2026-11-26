import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value = 1, extra = {}) => ({
  type: "NumericLiteral",
  value,
  ...extra,
});
const signed = (operator, argument) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const opts = (text = "") => ({ originalText: text });

describe("isConciselyPrintedArray", () => {
  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts())).toBe(
      true,
    );
  });

  it("returns true for ESTree-style numeric Literal nodes", () => {
    const node = arr([
      { type: "Literal", value: 1 },
      { type: "Literal", value: 2 },
    ]);
    expect(isConciselyPrintedArray(node, opts())).toBe(true);
  });

  it("returns true for TupleExpression", () => {
    const node = { type: "TupleExpression", elements: [num(1)] };
    expect(isConciselyPrintedArray(node, opts())).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), opts())).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray(
        { type: "ObjectExpression", elements: [num(1)] },
        opts(),
      ),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), opts())).toBe(false);
    expect(isConciselyPrintedArray(null, opts())).toBe(false);
  });

  it("returns false when an element is a hole (null)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), opts())).toBe(false);
  });

  it("returns false when an element is not numeric", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "StringLiteral", value: "a" }]),
        opts(),
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "Identifier", name: "x" }]), opts()),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: "str" }]),
        opts(),
      ),
    ).toBe(false);
  });

  it("accepts signed numeric literals", () => {
    const node = arr([signed("-", num(1)), signed("+", num(2)), num(3)]);
    expect(isConciselyPrintedArray(node, opts())).toBe(true);
  });

  it("rejects unary expressions that are not signs on numbers", () => {
    expect(
      isConciselyPrintedArray(arr([signed("!", num(1))]), opts()),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([signed("-", { type: "Identifier", name: "x" })]),
        opts(),
      ),
    ).toBe(false);
  });

  it("rejects signed numeric literal whose argument has a comment", () => {
    const arg = num(1, {
      comments: [
        { type: "CommentBlock", value: "c", leading: true, range: [1, 6] },
      ],
    });
    expect(isConciselyPrintedArray(arr([signed("-", arg)]), opts())).toBe(
      false,
    );
  });

  it("rejects an element with a trailing line comment on the same line", () => {
    const text = "[1, // c\n2]";
    const first = num(1, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          trailing: true,
          range: [4, 8],
        },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      false,
    );
  });

  it("accepts a trailing line comment that is preceded by a newline", () => {
    const text = "[1,\n// c\n2]";
    const first = num(1, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          trailing: true,
          range: [4, 8],
        },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      true,
    );
  });

  it("accepts trailing block comments", () => {
    const text = "[1 /* c */, 2]";
    const first = num(1, {
      comments: [
        {
          type: "CommentBlock",
          value: " c ",
          trailing: true,
          range: [3, 10],
        },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      true,
    );
  });

  it("accepts leading line comments", () => {
    const text = "[// c\n1, 2]";
    const first = num(1, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          leading: true,
          trailing: false,
          range: [1, 5],
        },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      true,
    );
  });

  it("rejects when only a later element has a same-line trailing line comment", () => {
    const text = "[1, 2 // c\n]";
    const second = num(2, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          trailing: true,
          range: [6, 10],
        },
      ],
    });
    expect(isConciselyPrintedArray(arr([num(1), second]), opts(text))).toBe(
      false,
    );
  });
});
