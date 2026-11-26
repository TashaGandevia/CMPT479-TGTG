import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const templateLiteral = (start, end, raws) => ({
  type: "TemplateLiteral",
  start,
  end,
  range: [start, end],
  quasis: raws.map(quasi),
  expressions: [],
});

const tagged = (start, end, quasiNode) => ({
  type: "TaggedTemplateExpression",
  start,
  end,
  range: [start, end],
  tag: { type: "Identifier", name: "tag", start, end: start + 3, range: [start, start + 3] },
  quasi: quasiNode,
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline TemplateLiteral that starts on the same line as preceding code", () => {
    const text = "x = `a\nb`;";
    const node = templateLiteral(4, 9, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TemplateLiteral that is preceded by a newline", () => {
    const text = "foo(\n  `a\nb`);";
    const node = templateLiteral(7, 12, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the TemplateLiteral has no newline in any quasi", () => {
    const text = "x = `ab`;";
    const node = templateLiteral(4, 8, ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true if any quasi contains a newline", () => {
    const text = "x = `a${1}b\nc`;";
    const node = templateLiteral(4, 14, ["a", "b\nc"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline TaggedTemplateExpression on the same line as preceding code", () => {
    const text = "x = tag`a\nb`;";
    const node = tagged(4, 12, templateLiteral(7, 12, ["a\nb"]));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline TaggedTemplateExpression preceded by a newline", () => {
    const text = "foo(\n  tag`a\nb`);";
    const node = tagged(7, 15, templateLiteral(10, 15, ["a\nb"]));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a single-line TaggedTemplateExpression", () => {
    const text = "x = tag`ab`;";
    const node = tagged(4, 11, templateLiteral(7, 11, ["ab"]));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they look multiline", () => {
    const text = "x = `a\nb`;";
    const node = {
      type: "StringLiteral",
      start: 4,
      end: 9,
      range: [4, 9],
      quasis: [quasi("a\nb")],
      quasi: templateLiteral(4, 9, ["a\nb"]),
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when the template starts at the beginning of the text", () => {
    const text = "`a\nb`;";
    const node = templateLiteral(0, 5, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("ignores spaces between the previous newline and the template", () => {
    const text = "a\n    `x\ny`";
    const node = templateLiteral(6, 11, ["x\ny"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
