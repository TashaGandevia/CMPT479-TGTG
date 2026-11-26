import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

function isEmptyDoc(doc) {
  if (doc === "" || doc === undefined || doc === null) {
    return true;
  }
  if (Array.isArray(doc)) {
    return doc.length === 0;
  }
  return false;
}

function createOptions(text) {
  const printed = new Set();
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: (commentPath) => {
        const comment = commentPath.node;
        return comment.block ? `/*${comment.value}*/` : `//${comment.value}`;
      },
      isBlockComment: (comment) => Boolean(comment.block),
    },
    printedComments: printed,
    [Symbol.for("printedComments")]: printed,
  };
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(Object.keys(result).sort()).toEqual(["leading", "trailing"]);
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
  });

  it("prints a leading comment only in the leading part", () => {
    const text = "/*lead*/ foo";
    const comment = {
      type: "CommentBlock",
      block: true,
      value: "lead",
      leading: true,
      trailing: false,
      start: 0,
      end: 8,
    };
    const node = { type: "Identifier", start: 9, end: 12, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options);

    expect(isEmptyDoc(result.leading)).toBe(false);
    expect(JSON.stringify(result.leading)).toContain("/*lead*/");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const text = "foo /*trail*/";
    const comment = {
      type: "CommentBlock",
      block: true,
      value: "trail",
      leading: false,
      trailing: true,
      start: 4,
      end: 13,
    };
    const node = { type: "Identifier", start: 0, end: 3, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options);

    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(false);
    expect(JSON.stringify(result.trailing)).toContain("/*trail*/");
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments when both exist", () => {
    const text = "/*a*/ foo /*b*/";
    const leadingComment = {
      type: "CommentBlock",
      block: true,
      value: "a",
      leading: true,
      trailing: false,
      start: 0,
      end: 5,
    };
    const trailingComment = {
      type: "CommentBlock",
      block: true,
      value: "b",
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
    const result = printCommentsSeparately(new AstPath(node), options);

    const leadingStr = JSON.stringify(result.leading);
    const trailingStr = JSON.stringify(result.trailing);
    expect(leadingStr).toContain("/*a*/");
    expect(leadingStr).not.toContain("/*b*/");
    expect(trailingStr).toContain("/*b*/");
    expect(trailingStr).not.toContain("/*a*/");
  });
});
