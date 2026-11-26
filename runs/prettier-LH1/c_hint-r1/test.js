import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

function makeTemplate(raws, start, end) {
  return {
    type: "TemplateLiteral",
    start,
    end,
    range: [start, end],
    quasis: raws.map((raw) => ({
      type: "TemplateElement",
      value: { raw, cooked: raw },
    })),
    expressions: [],
  };
}

function makeTagged(raws, start, end) {
  return {
    type: "TaggedTemplateExpression",
    start,
    end,
    range: [start, end],
    tag: { type: "Identifier", name: "tag", start, end: start + 3 },
    quasi: makeTemplate(raws, start + 3, end),
  };
}

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal not preceded by a newline", () => {
    const text = "const a = `x\ny`;";
    const node = makeTemplate(["x\ny"], 10, 16);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline template literal preceded by a newline", () => {
    const text = "const a =\n`x\ny`;";
    const node = makeTemplate(["x\ny"], 10, 16);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("ignores spaces between the previous newline and the template", () => {
    const text = "const a =\n   `x\ny`;";
    const node = makeTemplate(["x\ny"], 13, 19);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a single-line template literal", () => {
    const text = "const a = `xy`;";
    const node = makeTemplate(["xy"], 10, 14);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newline in any quasi", () => {
    const text = "foo(`a${b}c\nd`)";
    const node = makeTemplate(["a", "c\nd"], 4, 15);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline tagged template not preceded by a newline", () => {
    const text = "x = tag`a\nb`;";
    const node = makeTagged(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline tagged template preceded by a newline", () => {
    const text = "x =\ntag`a\nb`;";
    const node = makeTagged(["a\nb"], 4, 12);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a single-line tagged template", () => {
    const text = "x = tag`ab`;";
    const node = makeTagged(["ab"], 4, 11);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types", () => {
    const text = "x = 'a\\nb';";
    const node = {
      type: "StringLiteral",
      start: 4,
      end: 10,
      range: [4, 10],
      quasis: [{ value: { raw: "a\nb" } }],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true for a multiline template at the very start of the text", () => {
    const text = "`a\nb`";
    const node = makeTemplate(["a\nb"], 0, 5);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });
});
