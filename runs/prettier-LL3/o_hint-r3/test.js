import { describe, it, expect } from "@jest/globals";
import postprocess from "../src/language-js/parse/postprocess/index.js";

const createFile = (body, text) => ({
  type: "File",
  start: 0,
  end: text.length,
  program: {
    type: "Program",
    start: 0,
    end: text.length,
    sourceType: "module",
    body,
    directives: [],
  },
  comments: [],
});

const run = (body, text) =>
  postprocess(createFile(body, text), { parser: "babel", text });

describe("assertRaw (via postprocess)", () => {
  it("does not throw when a numeric literal's raw matches the source text", () => {
    const text = "1;";
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 2,
        expression: {
          type: "NumericLiteral",
          start: 0,
          end: 1,
          value: 1,
          extra: { raw: "1", rawValue: 1 },
        },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("throws when a literal's raw differs from the source slice", () => {
    const text = "1;";
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 2,
        expression: {
          type: "NumericLiteral",
          start: 0,
          end: 1,
          value: 2,
          extra: { raw: "2", rawValue: 2 },
        },
      },
    ];
    expect(() => run(body, text)).toThrow();
  });

  it("does not throw for a matching string literal", () => {
    const text = '"abc";';
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 6,
        expression: {
          type: "StringLiteral",
          start: 0,
          end: 5,
          value: "abc",
          extra: { raw: '"abc"', rawValue: "abc" },
        },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("ignores nodes that don't carry raw text", () => {
    const text = "foo;";
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 4,
        expression: {
          type: "Identifier",
          start: 0,
          end: 3,
          name: "foo",
        },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("uses value.raw for TemplateElement and accepts a match", () => {
    const text = "`a`;";
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 4,
        expression: {
          type: "TemplateLiteral",
          start: 0,
          end: 3,
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              start: 1,
              end: 2,
              value: { raw: "a", cooked: "a" },
              tail: true,
            },
          ],
        },
      },
    ];
    expect(() => run(body, text)).not.toThrow();
  });

  it("throws for a TemplateElement whose value.raw mismatches the source", () => {
    const text = "`a`;";
    const body = [
      {
        type: "ExpressionStatement",
        start: 0,
        end: 4,
        expression: {
          type: "TemplateLiteral",
          start: 0,
          end: 3,
          expressions: [],
          quasis: [
            {
              type: "TemplateElement",
              start: 1,
              end: 2,
              value: { raw: "b", cooked: "b" },
              tail: true,
            },
          ],
        },
      },
    ];
    expect(() => run(body, text)).toThrow();
  });
});
