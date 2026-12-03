import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

function quasi(raw) {
  return { type: "TemplateElement", value: { raw, cooked: raw } };
}

function templateLiteral(text, rawParts) {
  const start = text.indexOf("`");
  const end = text.lastIndexOf("`") + 1;
  return {
    type: "TemplateLiteral",
    start,
    end,
    range: [start, end],
    quasis: rawParts.map(quasi),
    expressions: [],
  };
}

function taggedTemplate(text, tagName, rawParts) {
  const start = text.indexOf(tagName);
  const end = text.lastIndexOf("`") + 1;
  return {
    type: "TaggedTemplateExpression",
    start,
    end,
    range: [start, end],
    tag: { type: "Identifier", name: tagName, start, end: start + tagName.length },
    quasi: templateLiteral(text, rawParts),
  };
}

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral that starts on a line with other code", () => {
    const text = "const x = `a\nb`;";
    const node = templateLiteral(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TemplateLiteral that is preceded by a newline", () => {
    const text = "foo(\n`a\nb`)";
    const node = templateLiteral(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when only whitespace separates the template from a preceding newline", () => {
    const text = "foo(\n   `a\nb`)";
    const node = templateLiteral(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a TemplateLiteral without newlines", () => {
    const text = "const x = `ab`;";
    const node = templateLiteral(text, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true for a multiline TaggedTemplateExpression not preceded by a newline", () => {
    const text = "const x = tag`a\nb`;";
    const node = taggedTemplate(text, "tag", ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "x =\n  tag`a\nb`;";
    const node = taggedTemplate(text, "tag", ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a TaggedTemplateExpression without newlines in its quasi", () => {
    const text = "const x = tag`ab`;";
    const node = taggedTemplate(text, "tag", ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newlines in any of the quasis", () => {
    const text = "const x = `a${1}b\nc`;";
    const node = templateLiteral(text, ["a", "b\nc"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for other node types", () => {
    const text = "const x = 'a\\\nb';";
    const node = {
      type: "StringLiteral",
      start: 10,
      end: 16,
      range: [10, 16],
      value: "ab",
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
