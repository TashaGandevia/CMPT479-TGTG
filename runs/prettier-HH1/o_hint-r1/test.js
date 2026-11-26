import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";
import { commentsPropertyInOptions } from "../src/constants.js";

const createOptions = (originalText) => ({
  originalText,
  locStart: (node) => node.start,
  locEnd: (node) => node.end,
  printer: {
    printComment: jest.fn((commentPath) => commentPath.node.value),
    isBlockComment: (comment) => comment.type === "Block",
  },
  [commentsPropertyInOptions]: new Set(),
});

const serialize = (doc) => JSON.stringify(doc ?? "");

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Foo", comments: [] };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Foo" };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(serialize(result.leading)).not.toMatch(/[A-Za-z]/);
    expect(serialize(result.trailing)).not.toMatch(/[A-Za-z]/);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("separates leading comments from trailing comments", () => {
    const text = "/*LEAD*/ foo /*TRAIL*/";
    const leadingComment = {
      type: "Block",
      value: "LEAD",
      leading: true,
      trailing: false,
      start: 0,
      end: 8,
    };
    const trailingComment = {
      type: "Block",
      value: "TRAIL",
      leading: false,
      trailing: true,
      start: 13,
      end: 22,
    };
    const node = {
      type: "Foo",
      comments: [leadingComment, trailingComment],
    };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options, {});

    const leading = serialize(result.leading);
    const trailing = serialize(result.trailing);

    expect(leading).toContain("LEAD");
    expect(leading).not.toContain("TRAIL");
    expect(trailing).toContain("TRAIL");
    expect(trailing).not.toContain("LEAD");
  });

  it("marks printed comments and calls the printer for each", () => {
    const text = "// lead\nfoo // trail";
    const leadingComment = {
      type: "Line",
      value: "// lead",
      leading: true,
      trailing: false,
      start: 0,
      end: 7,
    };
    const trailingComment = {
      type: "Line",
      value: "// trail",
      leading: false,
      trailing: true,
      start: 12,
      end: 20,
    };
    const node = {
      type: "Foo",
      comments: [leadingComment, trailingComment],
    };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options, {});

    expect(options.printer.printComment).toHaveBeenCalledTimes(2);
    expect(leadingComment.printed).toBe(true);
    expect(trailingComment.printed).toBe(true);
    expect(serialize(result.leading)).toContain("// lead");
    expect(serialize(result.trailing)).toContain("// trail");
  });

  it("returns only leading content when there are only leading comments", () => {
    const text = "/*ONLY*/ foo";
    const comment = {
      type: "Block",
      value: "ONLY",
      leading: true,
      trailing: false,
      start: 0,
      end: 8,
    };
    const node = { type: "Foo", comments: [comment] };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options, {});

    expect(serialize(result.leading)).toContain("ONLY");
    expect(serialize(result.trailing)).not.toContain("ONLY");
  });

  it("returns only trailing content when there are only trailing comments", () => {
    const text = "foo /*ONLY*/";
    const comment = {
      type: "Block",
      value: "ONLY",
      leading: false,
      trailing: true,
      start: 4,
      end: 12,
    };
    const node = { type: "Foo", comments: [comment] };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options, {});

    expect(serialize(result.trailing)).toContain("ONLY");
    expect(serialize(result.leading)).not.toContain("ONLY");
  });
});
