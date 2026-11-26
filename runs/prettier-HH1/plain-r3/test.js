import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

const printedCommentsSymbol = Symbol.for("printedComments");

function createOptions(originalText) {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: jest.fn((path) => "//" + path.node.value),
      isBlockComment: (comment) => comment.type === "Block",
    },
    [printedCommentsSymbol]: new Set(),
  };
}

const isEmptyDoc = (doc) =>
  doc === undefined ||
  doc === null ||
  doc === "" ||
  (Array.isArray(doc) && doc.length === 0);

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const options = createOptions("foo");
    const node = { type: "Identifier", start: 0, end: 3 };
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs for a node without comments", () => {
    const options = createOptions("foo");
    const node = { type: "Identifier", start: 0, end: 3 };
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment in leading and leaves trailing empty", () => {
    const options = createOptions("// hi\nfoo");
    const comment = {
      type: "Line",
      value: " hi",
      start: 0,
      end: 5,
      leading: true,
      trailing: false,
    };
    const node = {
      type: "Identifier",
      start: 6,
      end: 9,
      comments: [comment],
    };
    const result = printCommentsSeparately(new AstPath(node), options, {});

    expect(JSON.stringify(result.leading)).toContain("// hi");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
    expect(comment.printed).toBe(true);
  });

  it("prints a trailing comment in trailing and leaves leading empty", () => {
    const options = createOptions("foo; // hi");
    const comment = {
      type: "Line",
      value: " hi",
      start: 5,
      end: 10,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 0,
      end: 3,
      comments: [comment],
    };
    const result = printCommentsSeparately(new AstPath(node), options, {});

    expect(JSON.stringify(result.trailing)).toContain("// hi");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments of the same node", () => {
    const text = "// a\nfoo; // b";
    const options = createOptions(text);
    const leadingComment = {
      type: "Line",
      value: " a",
      start: 0,
      end: 4,
      leading: true,
      trailing: false,
    };
    const trailingComment = {
      type: "Line",
      value: " b",
      start: 10,
      end: 14,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 5,
      end: 8,
      comments: [leadingComment, trailingComment],
    };
    const result = printCommentsSeparately(new AstPath(node), options, {});

    const leading = JSON.stringify(result.leading);
    const trailing = JSON.stringify(result.trailing);
    expect(leading).toContain("// a");
    expect(leading).not.toContain("// b");
    expect(trailing).toContain("// b");
    expect(trailing).not.toContain("// a");
    expect(leadingComment.printed).toBe(true);
    expect(trailingComment.printed).toBe(true);
  });
});
