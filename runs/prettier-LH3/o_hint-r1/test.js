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
const opts = (text = "") => ({ originalText: text });

describe("isConciselyPrintedArray", () => {
  it("returns true for array of numeric literals", () => {
    expect(
      isConciselyPrintedArray(arr([num(1), num(2), num(3)]), opts("[1,2,3]")),
    ).toBe(true);
  });

  it("returns true for a single-element numeric array", () => {
    expect(isConciselyPrintedArray(arr([num(1)]), opts("[1]"))).toBe(true);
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

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", 1), signed("+", 2), num(3)]),
        opts("[-1,+2,3]"),
      ),
    ).toBe(true);
  });

  it("returns false when a signed numeric's argument has a comment", () => {
    const element = signed("-", 1);
    element.argument.comments = [
      { type: "Block", value: "x", leading: true, range: [1, 6] },
    ];
    expect(isConciselyPrintedArray(arr([element]), opts("[-/*x*/1]"))).toBe(
      false,
    );
  });

  it("returns false for non-numeric elements", () => {
    expect(
      isConciselyPrintedArray(
        arr([num(1), { type: "StringLiteral", value: "a" }]),
        opts(),
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(arr([{ type: "Identifier", name: "a" }]), opts()),
    ).toBe(false);
  });

  it("returns false for unary expressions that are not signed numerics", () => {
    expect(
      isConciselyPrintedArray(
        arr([
          {
            type: "UnaryExpression",
            operator: "!",
            argument: num(1),
          },
        ]),
        opts(),
      ),
    ).toBe(false);
    expect(
      isConciselyPrintedArray(
        arr([
          {
            type: "UnaryExpression",
            operator: "-",
            argument: { type: "Identifier", name: "a" },
          },
        ]),
        opts(),
      ),
    ).toBe(false);
  });

  it("returns false for holes (null elements)", () => {
    expect(isConciselyPrintedArray(arr([num(1), null]), opts("[1,,]"))).toBe(
      false,
    );
  });

  it("returns false when an element has a trailing line comment on the same line", () => {
    const text = "[1, // c\n 2]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", trailing: true, range: [4, 8] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      false,
    );
  });

  it("returns true when the trailing line comment is preceded by a newline", () => {
    const text = "[1,\n// c\n2]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", trailing: true, range: [4, 8] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      true,
    );
  });

  it("returns true when element has a trailing block comment", () => {
    const text = "[1 /* c */, 2]";
    const first = num(1, {
      comments: [
        { type: "Block", value: " c ", trailing: true, range: [3, 10] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first, num(2)]), opts(text))).toBe(
      true,
    );
  });

  it("returns true when element has only a leading line comment", () => {
    const text = "[// c\n1]";
    const first = num(1, {
      comments: [
        { type: "Line", value: " c", leading: true, range: [1, 5] },
      ],
    });
    expect(isConciselyPrintedArray(arr([first]), opts(text))).toBe(true);
  });

  it("returns false when a later element has same-line trailing line comment", () => {
    const text = "[1, 2 // c\n]";
    const second = num(2, {
      comments: [
        { type: "Line", value: " c", trailing: true, range: [6, 10] },
      ],
    });
    expect(isConciselyPrintedArray(arr([num(1), second]), opts(text))).toBe(
      false,
    );
  });
});
