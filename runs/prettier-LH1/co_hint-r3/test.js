import { describe, it, expect } from "@jest/globals";
import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({
  type: "TemplateElement",
  value: { raw, cooked: raw },
});

const templateLiteral = (start, raws) => ({
  type: "TemplateLiteral",
  start,
  range: [start, start + 10],
  quasis: raws.map(quasi),
  expressions: [],
});

const taggedTemplate = (start, raws, quasiStart = start + 3) => ({
  type: "TaggedTemplateExpression",
  start,
  range: [start, start + 20],
  tag: { type: "Identifier", name: "tag", start, range: [start, start + 3] },
  quasi: templateLiteral(quasiStart, raws),
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal not preceded by a newline", () => {
    const text = "foo = `a\nb`;";
    const node = templateLiteral(text.indexOf("`"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline template literal that starts on a new line", () => {
    const text = "foo =\n  `a\nb`;";
    const node = templateLiteral(text.indexOf("`"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "foo = `ab`;";
    const node = templateLiteral(text.indexOf("`"), ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newline in any of the quasis", () => {
    const text = "foo = `a${x}b\nc`;";
    const node = templateLiteral(text.indexOf("`"), ["a", "b\nc"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a multiline tagged template on the same line", () => {
    const text = "x = tag`a\nb`;";
    const node = taggedTemplate(text.indexOf("tag"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline tagged template preceded by a newline", () => {
    const text = "x =\ntag`a\nb`;";
    const node = taggedTemplate(text.indexOf("tag"), ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a single-line tagged template", () => {
    const text = "x = tag`ab`;";
    const node = taggedTemplate(text.indexOf("tag"), ["ab"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they look multiline", () => {
    const text = "foo = `a\nb`;";
    const node = {
      type: "Identifier",
      start: 6,
      range: [6, 10],
      quasis: [quasi("a\nb")],
      quasi: templateLiteral(6, ["a\nb"]),
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("only skips whitespace (not other characters) when looking backwards", () => {
    const text = "a\n   `x\ny`";
    const node = templateLiteral(text.indexOf("`"), ["x\ny"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when template starts at the beginning of the text", () => {
    const text = "`a\nb`";
    const node = templateLiteral(0, ["a\nb"]);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });
});
