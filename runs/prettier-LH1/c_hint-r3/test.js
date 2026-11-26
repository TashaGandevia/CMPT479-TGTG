import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const templateLiteral = (raws, start = 0) => ({
  type: "TemplateLiteral",
  quasis: raws.map(quasi),
  expressions: [],
  range: [start, start + 10],
  start,
  end: start + 10,
});

const taggedTemplate = (raws, start = 0) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag", range: [start, start + 3] },
  quasi: templateLiteral(raws, start + 3),
  range: [start, start + 13],
  start,
  end: start + 13,
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral not preceded by a newline", () => {
    const text = "foo(`a\nb`)";
    const node = templateLiteral(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TemplateLiteral that starts after a newline", () => {
    const text = "foo(\n`a\nb`)";
    const node = templateLiteral(["a\nb"], 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces and tabs between the preceding newline and the node", () => {
    const text = "foo(\n \t `a\nb`)";
    const node = templateLiteral(["a\nb"], 8);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a TemplateLiteral without newlines", () => {
    const text = "foo(`ab`)";
    const node = templateLiteral(["ab"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects a newline in any quasi", () => {
    const text = "foo(`a${x}\nb`)";
    const node = templateLiteral(["a", "\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline TaggedTemplateExpression not preceded by a newline", () => {
    const text = "x = tag`a\nb`";
    const node = taggedTemplate(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "x =\n  tag`a\nb`";
    const node = taggedTemplate(["a\nb"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a TaggedTemplateExpression without newlines in the quasi", () => {
    const text = "x = tag`ab`";
    const node = taggedTemplate(["ab"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if text has newlines", () => {
    const text = "foo(\nbar)";
    const node = {
      type: "Identifier",
      name: "bar",
      range: [5, 8],
      start: 5,
      end: 8,
      quasis: [quasi("a\nb")],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("does not treat a newline inside the template as a preceding newline", () => {
    const text = "a\nfoo `x\ny`";
    const node = taggedTemplate(["x\ny"], 2);
    // preceded by "\n" directly -> false
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
