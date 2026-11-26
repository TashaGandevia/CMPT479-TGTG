import { describe, it, expect } from "@jest/globals";
import { printCommentsSeparately } from "../src/main/comments/print.js";
import AstPath from "../src/common/ast-path.js";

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

const stringify = (doc) => JSON.stringify(doc) ?? "";

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const path = new AstPath(node);
    const result = printCommentsSeparately(path, createOptions("foo"), {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs when the node has no comments", () => {
    const node = { type: "Identifier", start: 0, end: 3 };
    const path = new AstPath(node);
    const { leading, trailing } = printCommentsSeparately(
      path,
      createOptions("foo"),
      {},
    );
    expect(stringify(leading)).not.toMatch(/[a-z]/i);
    expect(stringify(trailing)).not.toMatch(/[a-z]/i);
  });

  it("prints leading comments only in leading and trailing comments only in trailing", () => {
    const text = "/* lead */ foo /* trail */";
    const leadingComment = {
      type: "Block",
      value: "/* lead */",
      start: 0,
      end: 10,
      leading: true,
      trailing: false,
    };
    const trailingComment = {
      type: "Block",
      value: "/* trail */",
      start: 15,
      end: 26,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 11,
      end: 14,
      comments: [leadingComment, trailingComment],
    };
    const path = new AstPath(node);
    const { leading, trailing } = printCommentsSeparately(
      path,
      createOptions(text),
      {},
    );

    const l = stringify(leading);
    const t = stringify(trailing);
    expect(l).toContain("/* lead */");
    expect(l).not.toContain("/* trail */");
    expect(t).toContain("/* trail */");
    expect(t).not.toContain("/* lead */");
  });

  it("marks printed comments as printed", () => {
    const text = "// lead\nfoo // trail";
    const leadingComment = {
      type: "Line",
      value: "// lead",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const trailingComment = {
      type: "Line",
      value: "// trail",
      start: 12,
      end: 20,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 8,
      end: 11,
      comments: [leadingComment, trailingComment],
    };
    const path = new AstPath(node);
    const { leading, trailing } = printCommentsSeparately(
      path,
      createOptions(text),
      {},
    );
    expect(leadingComment.printed).toBe(true);
    expect(trailingComment.printed).toBe(true);
    expect(stringify(leading)).toContain("// lead");
    expect(stringify(trailing)).toContain("// trail");
  });

  it("returns only leading content when there are only leading comments", () => {
    const text = "/* a */ foo";
    const comment = {
      type: "Block",
      value: "/* a */",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const node = { type: "Identifier", start: 8, end: 11, comments: [comment] };
    const path = new AstPath(node);
    const { leading, trailing } = printCommentsSeparately(
      path,
      createOptions(text),
      {},
    );
    expect(stringify(leading)).toContain("/* a */");
    expect(stringify(trailing)).not.toContain("/* a */");
  });
});
