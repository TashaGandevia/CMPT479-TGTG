import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

const str = (doc) => JSON.stringify(doc) ?? "";

function createOptions(originalText, printComment) {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment:
        printComment ?? ((commentPath) => commentPath.node.value),
      isBlockComment: (comment) => Boolean(comment.block),
    },
    [Symbol.for("printedComments")]: new Set(),
    [Symbol.for("comments")]: [],
  };
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const text = "foo";
    const node = { type: "Identifier", start: 0, end: 3, comments: [] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("does not print any comment text when the node has no comments", () => {
    const text = "foo";
    const printComment = jest.fn(() => "SHOULD_NOT_APPEAR");
    const node = { type: "Identifier", start: 0, end: 3 };
    const options = createOptions(text, printComment);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(printComment).not.toHaveBeenCalled();
    expect(str(result.leading)).not.toContain("SHOULD_NOT_APPEAR");
    expect(str(result.trailing)).not.toContain("SHOULD_NOT_APPEAR");
  });

  it("puts leading comments in `leading` only", () => {
    const text = "/*LEAD*/ foo";
    const comment = {
      type: "CommentBlock",
      value: "LEADCOMMENT",
      block: true,
      leading: true,
      trailing: false,
      start: 0,
      end: 8,
    };
    const node = { type: "Identifier", start: 9, end: 12, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(str(result.leading)).toContain("LEADCOMMENT");
    expect(str(result.trailing)).not.toContain("LEADCOMMENT");
    expect(comment.printed).toBe(true);
  });

  it("puts trailing comments in `trailing` only", () => {
    const text = "foo /*TRAIL*/";
    const comment = {
      type: "CommentBlock",
      value: "TRAILCOMMENT",
      block: true,
      leading: false,
      trailing: true,
      start: 4,
      end: 13,
    };
    const node = { type: "Identifier", start: 0, end: 3, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(str(result.trailing)).toContain("TRAILCOMMENT");
    expect(str(result.leading)).not.toContain("TRAILCOMMENT");
    expect(comment.printed).toBe(true);
  });

  it("handles leading and trailing comments on the same node", () => {
    const text = "/*A*/ foo /*B*/";
    const leadingComment = {
      type: "CommentBlock",
      value: "AAA",
      block: true,
      leading: true,
      trailing: false,
      start: 0,
      end: 5,
    };
    const trailingComment = {
      type: "CommentBlock",
      value: "BBB",
      block: true,
      leading: false,
      trailing: true,
      start: 10,
      end: 15,
    };
    const node = {
      type: "Identifier",
      start: 6,
      end: 9,
      comments: [leadingComment, trailingComment],
    };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(str(result.leading)).toContain("AAA");
    expect(str(result.leading)).not.toContain("BBB");
    expect(str(result.trailing)).toContain("BBB");
    expect(str(result.trailing)).not.toContain("AAA");
  });

  it("does not treat dangling comments as leading or trailing", () => {
    const text = "foo // dangling";
    const comment = {
      type: "CommentLine",
      value: "DANGLING",
      leading: false,
      trailing: false,
      start: 4,
      end: 15,
    };
    const node = { type: "Identifier", start: 0, end: 3, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options, {});
    expect(str(result.leading)).not.toContain("DANGLING");
    expect(str(result.trailing)).not.toContain("DANGLING");
  });
});
