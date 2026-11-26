import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw } });

const templateLiteral = (start, raws) => ({
  type: "TemplateLiteral",
  start,
  range: [start, start + 1],
  quasis: raws.map(quasi),
  expressions: [],
});

const tagged = (start, raws) => ({
  type: "TaggedTemplateExpression",
  start,
  range: [start, start + 1],
  tag: { type: "Identifier", name: "tag" },
  quasi: {
    type: "TemplateLiteral",
    quasis: raws.map(quasi),
    expressions: [],
  },
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral that starts on a line with other code", () => {
    const text = "x = `a\nb`";
    const node = templateLiteral(text.indexOf("`"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a TemplateLiteral without newlines", () => {
    const text = "x = `ab`";
    const node = templateLiteral(text.indexOf("`"), ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the multiline template is preceded by a newline", () => {
    const text = "x =\n`a\nb`";
    const node = templateLiteral(text.indexOf("`"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces between the preceding newline and the template", () => {
    const text = "x =\n   `a\nb`";
    const node = templateLiteral(text.indexOf("`"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects a newline in any quasi", () => {
    const text = "x = `a${1}b\nc`";
    const node = templateLiteral(text.indexOf("`"), ["a", "b\nc"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline TaggedTemplateExpression on a line with other code", () => {
    const text = "x = tag`a\nb`";
    const node = tagged(text.indexOf("tag"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a TaggedTemplateExpression without newlines", () => {
    const text = "x = tag`ab`";
    const node = tagged(text.indexOf("tag"), ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "x =\ntag`a\nb`";
    const node = tagged(text.indexOf("tag"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "x = foo\n";
    const node = {
      type: "Identifier",
      start: 4,
      range: [4, 7],
      name: "foo",
      quasis: [quasi("a\nb")],
      quasi: { quasis: [quasi("a\nb")] },
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
