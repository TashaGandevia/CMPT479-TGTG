import { jest } from "@jest/globals";
import printCommentsSeparately_ from "../src/main/comments/print.js";
import * as printModule from "../src/main/comments/print.js";
import AstPath from "../src/common/ast-path.js";

const { printCommentsSeparately } = printModule;

function createOptions(originalText = "") {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: jest.fn((path) => path.node.value),
      isBlockComment: (comment) => comment.type === "Block",
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

function isEmptyDoc(doc) {
  return doc === "" || (Array.isArray(doc) && doc.length === 0) || doc === undefined;
}

describe("printCommentsSeparately", () => {
  it("is exported as a function", () => {
    expect(typeof printCommentsSeparately).toBe("function");
    expect(printCommentsSeparately_).toBeUndefined();
  });

  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", name: "a" };
    const path = new AstPath(node);
    const result = printCommentsSeparately(path, createOptions("a"), {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Identifier", name: "a" };
    const path = new AstPath(node);
    const options = createOptions("a");
    const result = printCommentsSeparately(path, options, {});
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment only in the leading part", () => {
    const comment = {
      type: "Block",
      value: "LEADING_TEXT",
      leading: true,
      trailing: false,
      start: 0,
      end: 8,
    };
    const node = { type: "Identifier", name: "a", comments: [comment] };
    const path = new AstPath(node);
    const options = createOptions("/* x */ a");
    const result = printCommentsSeparately(path, options, {});

    expect(JSON.stringify(result.leading)).toContain("LEADING_TEXT");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const comment = {
      type: "Block",
      value: "TRAILING_TEXT",
      leading: false,
      trailing: true,
      start: 2,
      end: 10,
    };
    const node = { type: "Identifier", name: "a", comments: [comment] };
    const path = new AstPath(node);
    const options = createOptions("a /* x */");
    const result = printCommentsSeparately(path, options, {});

    expect(JSON.stringify(result.trailing)).toContain("TRAILING_TEXT");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments of the same node", () => {
    const leadingComment = {
      type: "Block",
      value: "LEAD",
      leading: true,
      trailing: false,
      start: 0,
      end: 5,
    };
    const trailingComment = {
      type: "Block",
      value: "TRAIL",
      leading: false,
      trailing: true,
      start: 8,
      end: 13,
    };
    const node = {
      type: "Identifier",
      name: "a",
      comments: [leadingComment, trailingComment],
    };
    const path = new AstPath(node);
    const options = createOptions("/*l*/ a /*t*/");
    const result = printCommentsSeparately(path, options, {});

    const leadingStr = JSON.stringify(result.leading);
    const trailingStr = JSON.stringify(result.trailing);
    expect(leadingStr).toContain("LEAD");
    expect(leadingStr).not.toContain("TRAIL");
    expect(trailingStr).toContain("TRAIL");
    expect(trailingStr).not.toContain("LEAD");
  });
});
