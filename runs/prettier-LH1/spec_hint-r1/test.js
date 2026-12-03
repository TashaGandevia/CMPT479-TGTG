import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const templateLiteral = (raws, start, end) => ({
  type: "TemplateLiteral",
  quasis: raws.map(quasi),
  expressions: [],
  range: [start, end],
  start,
  end,
});

const tagged = (raws, start, end) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag" },
  quasi: templateLiteral(raws, start + 3, end),
  range: [start, end],
  start,
  end,
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal not preceded by a newline", () => {
    const text = "const a = `\nfoo`;";
    const node = templateLiteral(["\nfoo"], 10, 16);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "const a = `foo`;";
    const node = templateLiteral(["foo"], 10, 15);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template starts on a new line", () => {
    const text = "foo(\n`a\nb`)";
    const node = templateLiteral(["a\nb"], 5, 11);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when only whitespace separates the template from a previous newline", () => {
    const text = "foo(\n   `a\nb`)";
    const node = templateLiteral(["a\nb"], 8, 14);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when the template is at the start of the text", () => {
    const text = "`a\nb`";
    const node = templateLiteral(["a\nb"], 0, 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("detects newlines in any quasi", () => {
    const text = "x = `a${b}c\nd`;";
    const node = templateLiteral(["a", "c\nd"], 4, 14);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline tagged template not preceded by a newline", () => {
    const text = "x = tag`a\nb`;";
    const node = tagged(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template without newlines", () => {
    const text = "x = tag`ab`;";
    const node = tagged(["ab"], 4, 11);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline tagged template that begins on its own line", () => {
    const text = "x =\ntag`a\nb`;";
    const node = tagged(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "x = foo;";
    const node = {
      type: "Identifier",
      name: "foo",
      quasis: [quasi("a\nb")],
      range: [4, 7],
      start: 4,
      end: 7,
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
