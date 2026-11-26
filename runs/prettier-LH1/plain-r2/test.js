import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

function makeTemplate(text, rawValues) {
  const start = text.indexOf("`");
  const end = text.lastIndexOf("`") + 1;
  return {
    type: "TemplateLiteral",
    range: [start, end],
    start,
    end,
    quasis: rawValues.map((raw) => ({
      type: "TemplateElement",
      value: { raw, cooked: raw },
    })),
    expressions: [],
  };
}

function makeTagged(text, rawValues) {
  const tagStart = text.indexOf("tag");
  const quasi = makeTemplate(text, rawValues);
  return {
    type: "TaggedTemplateExpression",
    range: [tagStart, quasi.range[1]],
    start: tagStart,
    end: quasi.range[1],
    tag: { type: "Identifier", name: "tag" },
    quasi,
  };
}

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal not preceded by a newline", () => {
    const text = "const x = `a\nb`;";
    const node = makeTemplate(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a single-line template literal", () => {
    const text = "const x = `ab`;";
    const node = makeTemplate(text, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline template literal preceded by a newline", () => {
    const text = "foo(\n  `a\nb`);";
    const node = makeTemplate(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when the template is at the start of the text", () => {
    const text = "`a\nb`";
    const node = makeTemplate(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("detects a newline in any quasi", () => {
    const text = "x = `a${1}b\nc`;";
    const node = makeTemplate(text, ["a", "b\nc"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline tagged template not preceded by a newline", () => {
    const text = "const x = tag`a\nb`;";
    const node = makeTagged(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a single-line tagged template", () => {
    const text = "const x = tag`ab`;";
    const node = makeTagged(text, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a multiline tagged template preceded by a newline", () => {
    const text = "foo(\n  tag`a\nb`);";
    const node = makeTagged(text, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "const x = 'a\\nb';";
    const node = {
      type: "StringLiteral",
      range: [10, 16],
      start: 10,
      end: 16,
      quasis: [{ value: { raw: "a\nb" } }],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
