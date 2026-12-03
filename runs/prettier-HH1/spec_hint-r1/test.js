import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

const flatten = (doc) => JSON.stringify(doc);

const isEmptyDoc = (doc) =>
  doc === "" ||
  doc === undefined ||
  (Array.isArray(doc) && doc.length === 0);

function createOptions(originalText) {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: jest.fn((commentPath) => commentPath.node.value),
      isBlockComment: (comment) => comment.type === "Block",
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing properties", () => {
    const options = createOptions("foo");
    const node = { type: "Identifier", start: 0, end: 3 };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty docs when the node has no comments", () => {
    const options = createOptions("foo");
    const node = { type: "Identifier", start: 0, end: 3 };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment only in the leading part", () => {
    const text = "/* lead */ foo";
    const options = createOptions(text);
    const comment = {
      type: "Block",
      value: "/* lead */",
      start: 0,
      end: 10,
      leading: true,
      trailing: false,
    };
    const node = {
      type: "Identifier",
      start: 11,
      end: 14,
      comments: [comment],
    };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    expect(flatten(result.leading)).toContain("/* lead */");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const text = "foo /* trail */";
    const options = createOptions(text);
    const comment = {
      type: "Block",
      value: "/* trail */",
      start: 4,
      end: 15,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 0,
      end: 3,
      comments: [comment],
    };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    expect(flatten(result.trailing)).toContain("/* trail */");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("separates leading and trailing comments when both exist", () => {
    const text = "/* a */ foo /* b */";
    const options = createOptions(text);
    const lead = {
      type: "Block",
      value: "/* a */",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const trail = {
      type: "Block",
      value: "/* b */",
      start: 12,
      end: 19,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 8,
      end: 11,
      comments: [lead, trail],
    };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    const leading = flatten(result.leading);
    const trailing = flatten(result.trailing);
    expect(leading).toContain("/* a */");
    expect(leading).not.toContain("/* b */");
    expect(trailing).toContain("/* b */");
    expect(trailing).not.toContain("/* a */");
    expect(options.printer.printComment).toHaveBeenCalledTimes(2);
  });

  it("does not print comments that are in the ignored (already printed) set", () => {
    const text = "/* a */ foo";
    const options = createOptions(text);
    const comment = {
      type: "Block",
      value: "/* a */",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    options[Symbol.for("printedComments")].add(comment);
    const node = {
      type: "Identifier",
      start: 8,
      end: 11,
      comments: [comment],
    };
    const path = new AstPath(node);

    const result = printCommentsSeparately(path, options);

    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });
});
