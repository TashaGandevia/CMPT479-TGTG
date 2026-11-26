import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const node = (type, start, end, extra = {}) => ({
  type,
  start,
  end,
  range: [start, end],
  ...extra,
});

function buildAst(text, propertyType, propStart, propEnd, comments = []) {
  const key = node("Identifier", propStart, propStart + 1, { name: "a" });
  const valueEnd = text.indexOf("1", propStart) + 1;
  const value = node("NumericLiteral", valueEnd - 1, valueEnd, {
    value: 1,
    extra: { raw: "1", rawValue: 1 },
    raw: "1",
  });
  const property = node(propertyType, propStart, propEnd, {
    key,
    value,
    computed: false,
    static: false,
  });
  const classBody = node("ClassBody", 8, text.length, { body: [property] });
  const classDecl = node("ClassDeclaration", 0, text.length, {
    id: node("Identifier", 6, 7, { name: "A" }),
    superClass: null,
    body: classBody,
  });
  const program = node("Program", 0, text.length, {
    body: [classDecl],
    directives: [],
  });
  return {
    ast: node("File", 0, text.length, { program, comments }),
    property,
  };
}

describe("setContentEnd (via postprocess)", () => {
  it("sets __contentEnd before the trailing whitespace preceding the semicolon", () => {
    const text = "class A { a = 1 ; }";
    const { ast, property } = buildAst(text, "ClassProperty", 10, 17);
    postprocess(ast, { parser: "babel", text });
    expect(property.__contentEnd).toBe(15);
  });

  it("sets __contentEnd directly before the semicolon when there is no whitespace", () => {
    const text = "class A { a = 1; }";
    const { ast, property } = buildAst(text, "ClassProperty", 10, 16);
    postprocess(ast, { parser: "babel", text });
    expect(property.__contentEnd).toBe(15);
  });

  it("ignores comments between the content and the semicolon", () => {
    const text = "class A { a = 1 /* c */; }";
    const comments = [
      {
        type: "CommentBlock",
        value: " c ",
        start: 16,
        end: 23,
        range: [16, 23],
      },
    ];
    const { ast, property } = buildAst(text, "ClassProperty", 10, 24, comments);
    postprocess(ast, { parser: "babel", text });
    expect(property.__contentEnd).toBe(15);
  });

  it("does not set __contentEnd when the node does not end with a semicolon", () => {
    const text = "class A { a = 1 }";
    const { ast, property } = buildAst(text, "ClassProperty", 10, 15);
    postprocess(ast, { parser: "babel", text });
    expect(property.__contentEnd).toBeUndefined();
  });

  it("does not set __contentEnd on class declarations", () => {
    const text = "class A { a = 1; }";
    const { ast } = buildAst(text, "ClassProperty", 10, 16);
    postprocess(ast, { parser: "babel", text });
    expect(
      ast.program.body[0].__contentEnd,
    ).toBeUndefined();
  });
});
