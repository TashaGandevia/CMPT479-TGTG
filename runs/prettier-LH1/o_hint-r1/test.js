import { isTemplateOnItsOwnLine } from "../src/language-js/utilities/is-template-on-its-own-line.js";

const template = (raws, start = 0) => ({
  type: "TemplateLiteral",
  range: [start, start + 10],
  quasis: raws.map((raw) => ({ value: { raw } })),
  expressions: [],
});

const tagged = (raws, start = 0) => ({
  type: "TaggedTemplateExpression",
  range: [start, start + 12],
  tag: { type: "Identifier", name: "tag" },
  quasi: template(raws, start + 3),
});

describe("isTemplateOnItsOwnLine", () => {
  it("returns true for a multiline template literal that starts on the same line as preceding code", () => {
    const text = "const a = `\nfoo`;";
    const node = template(["\nfoo"], text.indexOf("`"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a template literal with no newlines", () => {
    const text = "const a = `foo`;";
    const node = template(["foo"], text.indexOf("`"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false when the template starts on its own line (newline precedes it)", () => {
    const text = "foo(\n`a\nb`);";
    const node = template(["a\nb"], text.indexOf("`"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("skips spaces/tabs when looking backwards for a newline", () => {
    const text = "foo(\n   \t`a\nb`);";
    const node = template(["a\nb"], text.indexOf("`"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("detects newline in any quasi", () => {
    const text = "x = `a${b}c\nd`;";
    const node = template(["a", "c\nd"], text.indexOf("`"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns true for a tagged template with multiline quasi", () => {
    const text = "const a = tag`a\nb`;";
    const node = tagged(["a\nb"], text.indexOf("tag"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });

  it("returns false for a tagged template without newlines in quasi", () => {
    const text = "const a = tag`ab`;";
    const node = tagged(["ab"], text.indexOf("tag"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for a tagged template that starts after a newline", () => {
    const text = "foo(\n  tag`a\nb`);";
    const node = tagged(["a\nb"], text.indexOf("tag"));
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("returns false for other node types even if they look like templates", () => {
    const text = "const a = foo;";
    const node = {
      type: "Identifier",
      range: [10, 13],
      quasis: [{ value: { raw: "a\nb" } }],
      quasi: template(["a\nb"]),
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(false);
  });

  it("uses node.start when range is not provided", () => {
    const text = "const a = `\nfoo`;";
    const node = {
      type: "TemplateLiteral",
      start: text.indexOf("`"),
      end: text.length - 1,
      quasis: [{ value: { raw: "\nfoo" } }],
    };
    expect(isTemplateOnItsOwnLine(node, text)).toBe(true);
  });
});
