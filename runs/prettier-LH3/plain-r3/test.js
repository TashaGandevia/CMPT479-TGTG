import { describe, expect, it } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({ type: "NumericLiteral", value, ...extra });
const signed = (operator, value, extra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value),
  ...extra,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const comment = (type, start, end, extra = {}) => ({
  type,
  value: " c",
  start,
  end,
  range: [start, end],
  ...extra,
});

const options = { originalText: "" };

describe("isConciselyPrintedArray", () => {
  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray({ type: "ObjectExpression", properties: [] }, options),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), options)).toBe(false);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options)).toBe(false);
  });

  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options)).toBe(
      true,
    );
  });

  it("accepts estree-style numeric Literal nodes", () => {
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: 1 }, { type: "Literal", value: 2 }]),
        options,
      ),
    ).toBe(true);
  });

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2), num(3)]), options),
    ).toBe(true);
  });

  it("returns false when a signed numeric argument has a comment", () => {
    const element = signed("-", 1);
    element.argument.comments = [
      comment("Block", 0, 1, { leading: true, trailing: false }),
    ];
    expect(isConciselyPrintedArray(arr([element]), options)).toBe(false);
  });

  it("returns false for holes (null elements)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), options)).toBe(false);
  });

  it("returns false for non-numeric elements", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), { type: "StringLiteral", value: "a" }]), options),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "Identifier", name: "a" }]), options),
    ).toBe(false);
  });

  it("returns false for non-numeric unary expressions", () => {
    expect(
      isConciselyPrintedArray(
        arr([
          {
            type: "UnaryExpression",
            operator: "!",
            prefix: true,
            argument: num(1),
          },
        ]),
        options,
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([
          {
            type: "UnaryExpression",
            operator: "-",
            prefix: true,
            argument: { type: "Identifier", name: "x" },
          },
        ]),
        options,
      ),
    ).toBe(false);
  });

  it("returns false for a trailing line comment on the same line as the element", () => {
    const text = "[1, // c\n2]";
    const element = num(1, {
      comments: [comment("Line", 4, 8, { leading: false, trailing: true })],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(false);
  });

  it("works with CommentLine comment type too", () => {
    const text = "[1, // c\n2]";
    const element = num(1, {
      comments: [comment("CommentLine", 4, 8, { leading: false, trailing: true })],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(false);
  });

  it("returns true for a trailing line comment that starts on its own line", () => {
    const text = "[1,\n// c\n2]";
    const element = num(1, {
      comments: [comment("Line", 4, 8, { leading: false, trailing: true })],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns true for trailing block comments", () => {
    const text = "[1 /* c */, 2]";
    const element = num(1, {
      comments: [comment("Block", 3, 10, { leading: false, trailing: true })],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns true for leading line comments on elements", () => {
    const text = "[// c\n1, 2]";
    const element = num(1, {
      comments: [comment("Line", 1, 5, { leading: true, trailing: false })],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns false if any one element disqualifies the array", () => {
    const text = "[1, 2 // c\n, 3]";
    const bad = num(2, {
      comments: [comment("Line", 6, 10, { leading: false, trailing: true })],
    });
    expect(
      isConciselyPrintedArray(arr([num(1), bad, num(3)]), { originalText: text }),
    ).toBe(false);
  });
});
