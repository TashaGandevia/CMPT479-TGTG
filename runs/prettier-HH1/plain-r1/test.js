import { printCommentsSeparately } from "../src/main/comments/print.js";
import AstPath from "../src/common/ast-path.js";

const isEmptyDoc = (doc) =>
  doc === undefined ||
  doc === "" ||
  (Array.isArray(doc) && doc.every((part) => isEmptyDoc(part)));

function createOptions() {
  return {
    originalText: "/* hello */ foo",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: (commentPath) => `/*${commentPath.node.value}*/`,
      isBlockComment: (comment) => comment.type === "Block",
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", name: "foo", comments: [] };
    const path = new AstPath(node);
    const result = printCommentsSeparately(path, createOptions());

    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs for a node without comments", () => {
    const node = { type: "Identifier", name: "foo" };
    const path = new AstPath(node);
    const result = printCommentsSeparately(path, createOptions());

    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
  });

  it("prints a leading comment in the leading part only", () => {
    const comment = {
      type: "Block",
      value: " hello ",
      leading: true,
      trailing: false,
      printed: false,
      start: 0,
      end: 11,
    };
    const node = {
      type: "Identifier",
      name: "foo",
      start: 12,
      end: 15,
      comments: [comment],
    };
    const path = new AstPath(node);
    const result = printCommentsSeparately(path, createOptions());

    expect(JSON.stringify(result.leading)).toContain("hello");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
  });
});
