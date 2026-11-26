import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

const isEmptyDoc = (doc) =>
  doc === "" || (Array.isArray(doc) && doc.length === 0);

function createOptions(text, printComment) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment,
      isBlockComment: (comment) => comment.type === "Block",
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", start: 0, end: 1 };
    const path = new AstPath(node);
    const options = createOptions("a", jest.fn());
    const result = printCommentsSeparately(path, options);
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty docs when the node has no comments", () => {
    const node = { type: "Identifier", start: 0, end: 1 };
    const path = new AstPath(node);
    const printComment = jest.fn();
    const options = createOptions("a", printComment);
    const { leading, trailing } = printCommentsSeparately(path, options);
    expect(isEmptyDoc(leading)).toBe(true);
    expect(isEmptyDoc(trailing)).toBe(true);
    expect(printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment only in the leading part", () => {
    const text = "// hi\na";
    const comment = {
      type: "Line",
      value: " hi",
      start: 0,
      end: 5,
      leading: true,
      trailing: false,
      printed: false,
    };
    const node = { type: "Identifier", start: 6, end: 7, comments: [comment] };
    const path = new AstPath(node);
    const printComment = jest.fn(() => "// hi");
    const options = createOptions(text, printComment);

    const { leading, trailing } = printCommentsSeparately(path, options);

    expect(printComment).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(leading)).toContain("// hi");
    expect(isEmptyDoc(trailing)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const text = "a // bye";
    const comment = {
      type: "Line",
      value: " bye",
      start: 2,
      end: 8,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Identifier", start: 0, end: 1, comments: [comment] };
    const path = new AstPath(node);
    const printComment = jest.fn(() => "// bye");
    const options = createOptions(text, printComment);

    const { leading, trailing } = printCommentsSeparately(path, options);

    expect(printComment).toHaveBeenCalledTimes(1);
    expect(isEmptyDoc(leading)).toBe(true);
    expect(JSON.stringify(trailing)).toContain("// bye");
    expect(comment.printed).toBe(true);
  });
});
