import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

function createOptions(originalText) {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: (path) => path.node.value,
      isBlockComment: (comment) => comment.type === "Block",
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

const str = (doc) => JSON.stringify(doc);

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("does not print any comment text when the node has no comments", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(str(result.leading)).not.toContain("COMMENT");
    expect(str(result.trailing)).not.toContain("COMMENT");
  });

  it("puts leading comments in leading only and marks them printed", () => {
    const text = "/*LEAD*/ foo";
    const comment = {
      type: "Block",
      value: "/*LEAD*/",
      start: 0,
      end: 8,
      leading: true,
      trailing: false,
    };
    const node = { type: "Identifier", start: 9, end: 12, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(str(result.leading)).toContain("/*LEAD*/");
    expect(str(result.trailing)).not.toContain("LEAD");
    expect(comment.printed).toBe(true);
  });

  it("puts trailing comments in trailing only and marks them printed", () => {
    const text = "foo // TRAIL";
    const comment = {
      type: "Line",
      value: "// TRAIL",
      start: 4,
      end: 12,
      leading: false,
      trailing: true,
    };
    const node = { type: "Identifier", start: 0, end: 3, comments: [comment] };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(str(result.trailing)).toContain("// TRAIL");
    expect(str(result.leading)).not.toContain("TRAIL");
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments on the same node", () => {
    const text = "/*LEAD*/ foo // TRAIL";
    const lead = {
      type: "Block",
      value: "/*LEAD*/",
      start: 0,
      end: 8,
      leading: true,
      trailing: false,
    };
    const trail = {
      type: "Line",
      value: "// TRAIL",
      start: 13,
      end: 21,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 9,
      end: 12,
      comments: [lead, trail],
    };
    const options = createOptions(text);
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(str(result.leading)).toContain("/*LEAD*/");
    expect(str(result.leading)).not.toContain("TRAIL");
    expect(str(result.trailing)).toContain("// TRAIL");
    expect(str(result.trailing)).not.toContain("LEAD");
  });
});
