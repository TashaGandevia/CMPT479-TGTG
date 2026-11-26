import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const makeTemplate = (rawParts, start) => ({
  type: "TemplateLiteral",
  quasis: rawParts.map(quasi),
  expressions: [],
  start,
  range: [start, start + 10],
});

const makeTagged = (rawParts, start) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag" },
  quasi: makeTemplate(rawParts, start + 3),
  start,
  range: [start, start + 20],
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal that starts on a line with other code", () => {
    const text = "foo = `a\nb`";
    const node = makeTemplate(["a\nb"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline template at the very start of the text", () => {
    const text = "`a\nb`";
    const node = makeTemplate(["a\nb"], 0);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "foo = `ab`";
    const node = makeTemplate(["ab"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template is preceded by a newline", () => {
    const text = "foo =\n`a\nb`";
    const node = makeTemplate(["a\nb"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces between the preceding newline and the template", () => {
    const text = "foo =\n   `a\nb`";
    const node = makeTemplate(["a\nb"], 9);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newline in any quasi", () => {
    const text = "x = `a${b}\nc`";
    const node = makeTemplate(["a", "\nc"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a tagged template with a multiline quasi", () => {
    const text = "x = tag`a\nb`";
    const node = makeTagged(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template without newlines", () => {
    const text = "x = tag`ab`";
    const node = makeTagged(["ab"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline tagged template preceded by a newline", () => {
    const text = "x =\ntag`a\nb`";
    const node = makeTagged(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "foo\nbar";
    const node = {
      type: "Identifier",
      name: "bar",
      start: 4,
      range: [4, 7],
      quasis: [quasi("a\nb")],
      quasi: makeTemplate(["a\nb"], 4),
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
