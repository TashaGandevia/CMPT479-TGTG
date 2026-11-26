import { describe, it, expect } from "@jest/globals";
import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({
  type: "NumericLiteral",
  value,
  ...extra,
});

const signed = (operator, value, extra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value),
  ...extra,
});

const arr = (elements) => ({ type: "ArrayExpression", elements });

const comment = (type, start, extra = {}) => ({
  type,
  value: " c",
  start,
  end: start + 4,
  range: [start, start + 4],
  ...extra,
});

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns true for an array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options),
    ).toBe(true);
  });

  it("returns true for a single numeric element", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), options)).toBe(true);
  });

  it("accepts ESTree-style Literal nodes with number values", () => {
    expect(
      isConciselyPrintedArray(
        arr([
          { type: "Literal", value: 1 },
          { type: "Literal", value: 2 },
        ]),
        options,
      ),
    ).toBe(true);
  });

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([signed("-", 1), signed("+", 2)]), options),
    ).toBe(true);
  });

  it("returns true for a mix of unsigned and signed numbers", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), signed("-", 2), num(3)]), options),
    ).toBe(true);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options)).toBe(false);
  });

  it("returns false for non-array nodes", () => {
    expect(
      isConciselyPrintedArray(
        { type: "ObjectExpression", elements: [num(1)], properties: [] },
        options,
      ),
    ).toBe(false);
    expect(isConciselyPrintedArray(num(1), options)).toBe(false);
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

  it("returns false for Literal nodes that are not numbers", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: "1" }]), options),
    ).toBe(false);
  });

  it("returns false for array holes (null elements)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null, num(2)]), options)).toBe(
      false,
    );
  });

  it("returns false for unary expressions with non-sign operators", () => {
    expect(isConciselyPrintedArray(arr([signed("!", 1)]), options)).toBe(false);
    expect(isConciselyPrintedArray(arr([signed("~", 1)]), options)).toBe(false);
  });

  it("returns false for signed non-numeric arguments", () => {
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

  it("returns false when the argument of a signed number has a comment", () => {
    const element = signed("-", 1);
    element.argument.comments = [
      { type: "Block", value: " c ", leading: true, trailing: false },
    ];
    expect(isConciselyPrintedArray(arr([element]), options)).toBe(false);
  });

  it("returns false when an element has a trailing line comment on the same line", () => {
    const text = "[1, // c\n 2]";
    const element = num(1, {
      comments: [
        comment("Line", 4, { trailing: true, leading: false }),
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(false);
  });

  it("returns true when a trailing line comment is preceded by a newline", () => {
    const text = "[1,\n// c\n2]";
    const element = num(1, {
      comments: [
        comment("Line", 4, { trailing: true, leading: false }),
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns true when an element has a trailing block comment", () => {
    const text = "[1 /* c */, 2]";
    const element = num(1, {
      comments: [
        comment("Block", 3, { trailing: true, leading: false }),
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns true when an element has a leading line comment", () => {
    const text = "[// c\n1, 2]";
    const element = num(1, {
      comments: [
        comment("Line", 1, { leading: true, trailing: false }),
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("detects a trailing same-line comment on a signed numeric element", () => {
    const text = "[-1, // c\n 2]";
    const element = signed("-", 1, {
      comments: [
        comment("Line", 5, { trailing: true, leading: false }),
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(false);
  });
});
