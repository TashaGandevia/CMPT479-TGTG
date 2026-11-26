import * as prettier from "../src/index.js";

function parse(text, parser = "babel") {
  return prettier.__debug.parse(text, { parser }).ast;
}

function collectContentEnds(root) {
  const results = [];
  const seen = new Set();
  const walk = (value) => {
    if (!value || typeof value !== "object" || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item);
      }
      return;
    }
    if (typeof value.type === "string" && value.__contentEnd !== undefined) {
      results.push({ type: value.type, contentEnd: value.__contentEnd });
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "comments" || key === "tokens") {
        continue;
      }
      walk(child);
    }
  };
  walk(root);
  return results;
}

describe("setContentEnd (via postprocess)", () => {
  it("does not set __contentEnd when the statement has no trailing semicolon", () => {
    const ast = parse("foo\nlet a = 1\n");
    expect(collectContentEnds(ast)).toEqual([]);
  });

  it("sets __contentEnd before a block comment that precedes the semicolon", () => {
    const text = "foo /* c */ ;";
    const ast = parse(text);
    const ends = collectContentEnds(ast).map((x) => x.contentEnd);
    expect(ends.length).toBeGreaterThan(0);
    for (const end of ends) {
      expect(end).toBe(3);
      expect(text.slice(0, end)).toBe("foo");
    }
  });

  it("sets __contentEnd before a line comment and newline preceding the semicolon", () => {
    const text = "let a = 1 // c\n;";
    const ast = parse(text);
    const ends = collectContentEnds(ast).map((x) => x.contentEnd);
    expect(ends.length).toBeGreaterThan(0);
    for (const end of ends) {
      expect(end).toBe(9);
      expect(text.slice(0, end)).toBe("let a = 1");
    }
  });

  it("sets __contentEnd right before the semicolon when there is nothing in between", () => {
    const text = "foo;";
    const ast = parse(text);
    const ends = collectContentEnds(ast).map((x) => x.contentEnd);
    for (const end of ends) {
      expect(end).toBe(3);
    }
  });

  it("only reports values that point at the end of content, not past the semicolon", () => {
    const text = "foo   ;\nlet b = 2  /* x */  ;\n";
    const ast = parse(text);
    const ends = collectContentEnds(ast).map((x) => x.contentEnd);
    for (const end of ends) {
      expect(text[end - 1]).not.toBe(" ");
      expect(text[end - 1]).not.toBe(";");
    }
  });
});
