import { describe, expect, it } from "@jest/globals";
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
    [Symbol.for("comments")]: [],
  };
}

function isEmptyDoc(doc) {
  if (doc === undefined) {
    return true;
  }
  const json = JSON.stringify(doc);
  return json === '""' || json === "[]";
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", name: "foo" };
    const result = printCommentsSeparately(
      new AstPath(node),
      createOptions("foo"),
    );
    expect(Object.keys(result).sort()).toEqual(["leading", "trailing"]);
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Identifier", name: "foo" };
    const { leading, trailing } = printCommentsSeparately(
      new AstPath(node),
      createOptions("foo"),
    );
    expect(isEmptyDoc(leading)).toBe(true);
    expect(isEmptyDoc(trailing)).toBe(true);
  });

  it("returns empty docs when comments array is empty", () => {
    const node = { type: "Identifier", comments: [] };
    const { leading, trailing } = printCommentsSeparately(
      new AstPath(node),
      createOptions("foo"),
    );
    expect(isEmptyDoc(leading)).toBe(true);
    expect(isEmptyDoc(trailing)).toBe(true);
  });

  it("prints leading comments in leading and leaves trailing empty", () => {
    const comment = {
      type: "Line",
      value: "// lead",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const { leading, trailing } = printCommentsSeparately(
      new AstPath(node),
      createOptions("// lead\nfoo"),
    );
    expect(JSON.stringify(leading)).toContain("// lead");
    expect(isEmptyDoc(leading)).toBe(false);
    expect(isEmptyDoc(trailing)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("prints trailing comments in trailing and leaves leading empty", () => {
    const comment = {
      type: "Line",
      value: "// trail",
      start: 4,
      end: 12,
      leading: false,
      trailing: true,
    };
    const node = { type: "Identifier", comments: [comment] };
    const { leading, trailing } = printCommentsSeparately(
      new AstPath(node),
      createOptions("foo // trail"),
    );
    expect(JSON.stringify(trailing)).toContain("// trail");
    expect(isEmptyDoc(trailing)).toBe(false);
    expect(isEmptyDoc(leading)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("separates leading and trailing comments of the same node", () => {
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
    const node = { type: "Identifier", comments: [lead, trail] };
    const { leading, trailing } = printCommentsSeparately(
      new AstPath(node),
      createOptions("/* a */ foo /* b */"),
    );
    const leadingJson = JSON.stringify(leading);
    const trailingJson = JSON.stringify(trailing);
    expect(leadingJson).toContain("/* a */");
    expect(leadingJson).not.toContain("/* b */");
    expect(trailingJson).toContain("/* b */");
    expect(trailingJson).not.toContain("/* a */");
  });
});
