import { isConciselyPrintedArray } from "../src/language-js/print/array.js";

const num = (value, extra = {}) => ({
  type: "NumericLiteral",
  value,
  ...extra,
});
const arr = (elements) => ({ type: "ArrayExpression", elements });
const signed = (operator, value, extra = {}) => ({
  type: "UnaryExpression",
  operator,
  prefix: true,
  argument: num(value, extra),
});

describe("isConciselyPrintedArray", () => {
  const options = { originalText: "" };

  it("returns false for non-array nodes", () => {
    expect(isConciselyPrintedArray({ type: "ObjectExpression" }, options)).toBe(
      false,
    );
    expect(
      isConciselyPrintedArray({ type: "Identifier", name: "a" }, options),
    ).toBe(false);
  });

  it("returns false for an empty array", () => {
    expect(isConciselyPrintedArray(arr([]), options)).toBe(false);
  });

  it("returns true for an array of numeric literals", () => {
    expect(isConciselyPrintedArray(arr([num(1), num(2), num(3)]), options)).toBe(
      true,
    );
  });

  it("returns true for ESTree-style numeric Literal nodes", () => {
    expect(
      isConciselyPrintedArray(
        arr([{ type: "Literal", value: 1 }, { type: "Literal", value: 2 }]),
        options,
      ),
    ).toBe(true);
  });

  it("returns true for signed numeric literals", () => {
    expect(
      isConciselyPrintedArray(
        arr([signed("-", 1), signed("+", 2), num(3)]),
        options,
      ),
    ).toBe(true);
  });

  it("returns false when an element is a hole", () => {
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
      isConciselyPrintedArray(
        arr([{ type: "Identifier", name: "x" }]),
        options,
      ),
    ).toBe(false);
  });

  it("returns false for non-numeric Literal nodes", () => {
    expect(
      isConciselyPrintedArray(arr([{ type: "Literal", value: "a" }]), options),
    ).toBe(false);
  });

  it("returns false for unary expressions with non-sign operators", () => {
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
  });

  it("returns false when signed numeric argument has a comment", () => {
    const element = signed("-", 1, {
      comments: [
        { type: "CommentBlock", value: "c", leading: true, trailing: false },
      ],
    });
    expect(isConciselyPrintedArray(arr([element]), options)).toBe(false);
  });

  it("returns true when a numeric element has a leading line comment", () => {
    const element = num(1, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          leading: true,
          trailing: false,
          start: 0,
          end: 3,
          range: [0, 3],
        },
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element]), { originalText: "// c\n1" }),
    ).toBe(true);
  });

  it("returns true when a numeric element has a trailing block comment", () => {
    const element = num(1, {
      comments: [
        {
          type: "CommentBlock",
          value: " c ",
          leading: false,
          trailing: true,
          start: 4,
          end: 11,
          range: [4, 11],
        },
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element]), {
        originalText: "[1, /* c */\n2]",
      }),
    ).toBe(true);
  });

  it("returns false when a numeric element has a trailing line comment on the same line", () => {
    const text = "[1, // c\n2]";
    const element = num(1, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          leading: false,
          trailing: true,
          start: 4,
          end: 8,
          range: [4, 8],
        },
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
        {
          type: "CommentLine",
          value: " c",
          leading: false,
          trailing: true,
          start: 4,
          end: 8,
          range: [4, 8],
        },
      ],
    });
    expect(
      isConciselyPrintedArray(arr([element, num(2)]), { originalText: text }),
    ).toBe(true);
  });

  it("returns false if any one element fails the check", () => {
    const text = "[1, 2, // c\n3]";
    const bad = num(2, {
      comments: [
        {
          type: "CommentLine",
          value: " c",
          leading: false,
          trailing: true,
          start: 7,
          end: 11,
          range: [7, 11],
        },
      ],
    });
    expect(
      isConciselyPrintedArray(arr([num(1), bad, num(3)]), {
        originalText: text,
      }),
    ).toBe(false);
  });
});
