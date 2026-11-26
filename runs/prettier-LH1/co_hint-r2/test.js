import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const templateLiteral = (raws, start, end) => ({
  type: "TemplateLiteral",
  quasis: raws.map(quasi),
  expressions: [],
  start,
  end,
  range: [start, end],
});

const taggedTemplate = (raws, start, end) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag" },
  quasi: templateLiteral(raws, start, end),
  start,
  end,
  range: [start, end],
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal that starts on a line with other code", () => {
    const text = "foo(`a\nb`)";
    const node = templateLiteral(["a\nb"], 4, 10);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline template literal at the beginning of the text", () => {
    const text = "`a\nb`";
    const node = templateLiteral(["a\nb"], 0, 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "foo(`ab`)";
    const node = templateLiteral(["ab"], 4, 8);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template starts its own line (preceded by newline)", () => {
    const text = "x\n`a\nb`";
    const node = templateLiteral(["a\nb"], 2, 7);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces and tabs between the newline and the template", () => {
    const text = "x\n \t  `a\nb`";
    const node = templateLiteral(["a\nb"], 7, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when non-whitespace precedes the template on the same line", () => {
    const text = "x = `a\nb`";
    const node = templateLiteral(["a\nb"], 4, 9);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("detects newlines in any quasi", () => {
    const text = "x = `a${1}\nb`";
    const node = templateLiteral(["a", "\nb"], 4, 13);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a tagged template with a multiline quasi", () => {
    const text = "x = tag`a\nb`";
    const node = taggedTemplate(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template without newlines in the quasi", () => {
    const text = "x = tag`ab`";
    const node = taggedTemplate(["ab"], 4, 11);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline tagged template that starts its own line", () => {
    const text = "x\n  tag`a\nb`";
    const node = taggedTemplate(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they look multiline", () => {
    const text = "foo(`a\nb`)";
    const node = {
      type: "StringLiteral",
      quasis: [quasi("a\nb")],
      quasi: templateLiteral(["a\nb"], 4, 10),
      start: 4,
      end: 10,
      range: [4, 10],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
