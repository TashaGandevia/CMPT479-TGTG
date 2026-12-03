import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({
  type: "TemplateElement",
  value: { raw, cooked: raw },
});

const templateLiteral = (start, raws) => ({
  type: "TemplateLiteral",
  start,
  end: start + 10,
  range: [start, start + 10],
  quasis: raws.map(quasi),
  expressions: [],
});

const taggedTemplate = (start, raws) => ({
  type: "TaggedTemplateExpression",
  start,
  end: start + 10,
  range: [start, start + 10],
  tag: { type: "Identifier", name: "tag", start, end: start + 3 },
  quasi: templateLiteral(start + 3, raws),
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral not preceded by a newline", () => {
    const text = "foo(`a\nb`)";
    const node = templateLiteral(4, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TemplateLiteral preceded by a newline", () => {
    const text = "foo(\n`a\nb`)";
    const node = templateLiteral(5, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when only spaces separate the template from a previous newline", () => {
    const text = "\n  `a\nb`";
    const node = templateLiteral(3, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when the template is preceded by spaces on the same line", () => {
    const text = "x =   `a\nb`";
    const node = templateLiteral(6, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a TemplateLiteral without newlines", () => {
    const text = "foo(`ab`)";
    const node = templateLiteral(4, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects a newline in any of the quasis", () => {
    const text = "foo(`a${x}\nb`)";
    const node = templateLiteral(4, ["a", "\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline TaggedTemplateExpression not preceded by a newline", () => {
    const text = "x = tag`a\nb`";
    const node = taggedTemplate(4, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "x =\ntag`a\nb`";
    const node = taggedTemplate(4, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a TaggedTemplateExpression without newlines", () => {
    const text = "x = tag`ab`";
    const node = taggedTemplate(4, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "foo\nbar";
    const node = {
      type: "Identifier",
      name: "bar",
      start: 4,
      end: 7,
      range: [4, 7],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they have a quasi with newlines", () => {
    const text = "foo(x)";
    const node = {
      type: "CallExpression",
      start: 0,
      end: 6,
      range: [0, 6],
      quasis: [quasi("a\nb")],
      quasi: templateLiteral(0, ["a\nb"]),
    };
    expect(isTemplateOnItsOrnLineSafe(node, text)).toBe(false);
  });

  it("returns true for a multiline template at the very start of the text", () => {
    const text = "`a\nb`";
    const node = templateLiteral(0, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });
});

function isTemplateOnItsOrnLineSafe(node, text) {
  return isTemplateOnItsOwnLine(node, text);
}
