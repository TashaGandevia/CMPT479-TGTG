import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const quasi = (raw) => ({ type: "TemplateElement", value: { raw, cooked: raw } });

const templateLiteral = (raws, start = 0) => ({
  type: "TemplateLiteral",
  quasis: raws.map(quasi),
  expressions: [],
  start,
  end: start + 10,
  range: [start, start + 10],
});

const tagged = (raws, start = 0) => ({
  type: "TaggedTemplateExpression",
  tag: { type: "Identifier", name: "tag" },
  quasi: templateLiteral(raws, start + 3),
  start,
  end: start + 15,
  range: [start, start + 15],
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal starting on a line with other code", () => {
    const text = "foo = `a\nb`;";
    const node = templateLiteral(["a\nb"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a multiline template literal that starts after a newline", () => {
    const text = "foo =\n`a\nb`;";
    const node = templateLiteral(["a\nb"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when only whitespace separates the template from a preceding newline", () => {
    const text = "foo =\n   `a\nb`;";
    const node = templateLiteral(["a\nb"], 9);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a template literal without newlines", () => {
    const text = "foo = `ab`;";
    const node = templateLiteral(["ab"], 6);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns true when the template is at the very start of the text", () => {
    const text = "`a\nb`;";
    const node = templateLiteral(["a\nb"], 0);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("detects a newline in any quasi", () => {
    const text = "x = `a${1}\nb`;";
    const node = templateLiteral(["a", "\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a tagged template with a multiline quasi", () => {
    const text = "x = tag`a\nb`;";
    const node = tagged(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template with a multiline quasi that starts after a newline", () => {
    const text = "x =\ntag`a\nb`;";
    const node = tagged(["a\nb"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a tagged template without newlines", () => {
    const text = "x = tag`ab`;";
    const node = tagged(["ab"], 4);
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if text has newlines", () => {
    const text = "x = foo\nbar;";
    const node = {
      type: "Identifier",
      name: "foo",
      quasis: [quasi("a\nb")],
      start: 4,
      end: 7,
      range: [4, 7],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });
});
