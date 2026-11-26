import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raws) => ({
  type: "TemplateLiteral",
  quasis: raws.map((raw) => ({
    type: "TemplateElement",
    value: { raw, cooked: raw },
  })),
  expressions: [],
});

const withLoc = (node, start, end) => ({
  ...node,
  start,
  end,
  range: [start, end],
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral that starts on the same line as preceding code", () => {
    const text = "const a = `\nfoo`;";
    const node = withLoc(quasi(["\nfoo"]), 10, 16);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a TemplateLiteral without newlines", () => {
    const text = "const a = `foo`;";
    const node = withLoc(quasi(["foo"]), 10, 15);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template is preceded by a newline", () => {
    const text = "foo(\n`a\nb`);";
    const node = withLoc(quasi(["a\nb"]), 5, 11);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces between the preceding newline and the template", () => {
    const text = "foo(\n    `a\nb`);";
    const node = withLoc(quasi(["a\nb"]), 9, 15);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newline in any quasi", () => {
    const text = "x = `a${b}c\nd`;";
    const node = withLoc(quasi(["a", "c\nd"]), 4, 14);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline TaggedTemplateExpression on the same line as code", () => {
    const text = "x = tag`a\nb`;";
    const node = withLoc(
      {
        type: "TaggedTemplateExpression",
        tag: { type: "Identifier", name: "tag" },
        quasi: quasi(["a\nb"]),
      },
      4,
      12,
    );
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a TaggedTemplateExpression whose quasi has no newline", () => {
    const text = "x = tag`ab`;";
    const node = withLoc(
      {
        type: "TaggedTemplateExpression",
        tag: { type: "Identifier", name: "tag" },
        quasi: quasi(["ab"]),
      },
      4,
      11,
    );
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "x =\ntag`a\nb`;";
    const node = withLoc(
      {
        type: "TaggedTemplateExpression",
        tag: { type: "Identifier", name: "tag" },
        quasi: quasi(["a\nb"]),
      },
      4,
      12,
    );
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they have quasis with newlines", () => {
    const text = "x = `a\nb`;";
    const node = withLoc(
      { type: "Identifier", name: "x", quasi: quasi(["a\nb"]), quasis: [] },
      4,
      9,
    );
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("works when the template starts at the beginning of the text", () => {
    const text = "`a\nb`;";
    const node = withLoc(quasi(["a\nb"]), 0, 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });
});
