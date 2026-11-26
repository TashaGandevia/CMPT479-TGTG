import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const template = (raws, start, end) => ({
  type: "TemplateLiteral",
  quasis: raws.map((raw) => ({ type: "TemplateElement", value: { raw } })),
  expressions: [],
  range: [start, end],
  start,
  end,
});

const tagged = (raws, start, end, quasiStart) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag" },
  quasi: template(raws, quasiStart, end),
  range: [start, end],
  start,
  end,
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal not preceded by a newline", () => {
    const text = "foo(`a\nb`)";
    const node = template(["a\nb"], 4, 9);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline template literal at the start of the text", () => {
    const text = "`a\nb`";
    const node = template(["a\nb"], 0, 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "foo(`ab`)";
    const node = template(["ab"], 4, 8);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template literal is preceded by a newline", () => {
    const text = "foo(\n`a\nb`)";
    const node = template(["a\nb"], 5, 10);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when only spaces separate the template from a previous newline", () => {
    const text = "foo(\n   `a\nb`)";
    const node = template(["a\nb"], 8, 13);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects a newline in any quasi", () => {
    const text = "x = `a${1}\nb`";
    const node = template(["a", "\nb"], 4, 13);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline tagged template", () => {
    const text = "x = tag`a\nb`";
    const node = tagged(["a\nb"], 4, 12, 7);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template without newlines", () => {
    const text = "x = tag`ab`";
    const node = tagged(["ab"], 4, 11, 7);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline tagged template preceded by a newline", () => {
    const text = "x =\ntag`a\nb`";
    const node = tagged(["a\nb"], 4, 12, 7);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "foo\nbar";
    const node = {
      type: "Identifier",
      name: "foo",
      range: [0, 3],
      start: 0,
      end: 3,
      quasis: [{ value: { raw: "a\nb" } }],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
