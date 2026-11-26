import { describe, it, expect } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

function createOptions(text) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: (path) => {
        const comment = path.node;
        return comment.block ? `/*${comment.value}*/` : `//${comment.value}`;
      },
      isBlockComment: (comment) => Boolean(comment.block),
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

const serialize = (doc) => JSON.stringify(doc ?? "");

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const text = "foo";
    const node = { type: "Identifier", start: 0, end: 3 };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(Object.keys(result).sort()).toEqual(["leading", "trailing"]);
  });

  it("returns empty leading and trailing when node has no comments", () => {
    const text = "foo";
    const node = { type: "Identifier", start: 0, end: 3 };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(serialize(result.leading)).not.toContain("//");
    expect(serialize(result.trailing)).not.toContain("//");
    expect([...(result.leading || [])]).toHaveLength(0);
    expect([...(result.trailing || [])]).toHaveLength(0);
  });

  it("prints leading comments only in leading", () => {
    const text = "// hello\nfoo";
    const comment = {
      type: "Line",
      value: " hello",
      start: 0,
      end: 8,
      leading: true,
      trailing: false,
    };
    const node = {
      type: "Identifier",
      start: 9,
      end: 12,
      comments: [comment],
    };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(serialize(result.leading)).toContain("// hello");
    expect(serialize(result.trailing)).not.toContain("hello");
    expect(comment.printed).toBe(true);
  });

  it("prints trailing comments only in trailing", () => {
    const text = "foo // bye";
    const comment = {
      type: "Line",
      value: " bye",
      start: 4,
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
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(serialize(result.trailing)).toContain("// bye");
    expect(serialize(result.leading)).not.toContain("bye");
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments when both are present", () => {
    const text = "/* a */ foo // b";
    const lead = {
      type: "Block",
      block: true,
      value: " a ",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const trail = {
      type: "Line",
      value: " b",
      start: 12,
      end: 16,
      leading: false,
      trailing: true,
    };
    const node = {
      type: "Identifier",
      start: 8,
      end: 11,
      comments: [lead, trail],
    };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(serialize(result.leading)).toContain("/* a */");
    expect(serialize(result.leading)).not.toContain("// b");
    expect(serialize(result.trailing)).toContain("// b");
    expect(serialize(result.trailing)).not.toContain("/* a */");
  });

  it("ignores dangling comments (neither leading nor trailing)", () => {
    const text = "foo /* d */";
    const comment = {
      type: "Block",
      block: true,
      value: " d ",
      start: 4,
      end: 11,
      leading: false,
      trailing: false,
    };
    const node = {
      type: "Identifier",
      start: 0,
      end: 3,
      comments: [comment],
    };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions(text),
      {},
    );
    expect(serialize(result.leading)).not.toContain("/* d */");
    expect(serialize(result.trailing)).not.toContain("/* d */");
    expect(comment.printed).toBeFalsy();
  });
});
