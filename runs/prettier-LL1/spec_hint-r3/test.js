import { describe, it, expect } from "@jest/globals";
import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

// Build a tiny AST from text: single-letter identifiers and /* block */ comments.
function build(text, printerOverrides = {}) {
  const children = [];
  const comments = [];
  const re = /\/\*.*?\*\/|[a-z]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (m[0].startsWith("/*")) {
      comments.push({ type: "Comment", value: m[0], start, end });
    } else {
      children.push({ type: "Id", name: m[0], start, end });
    }
  }
  const ast = { type: "Root", start: 0, end: text.length, children, comments };
  const options = {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Comment",
      getCommentChildNodes: (node) => node.children ?? [],
      getVisitorKeys: (node) => (node.type === "Root" ? ["children"] : []),
      ...printerOverrides,
    },
  };
  return { ast, options, children, comments };
}

describe("breakTies (via attachComments)", () => {
  it("does nothing when there are no comments", () => {
    const { ast, options, children } = build("a b");
    expect(() => attachComments(ast, options)).not.toThrow();
    expect(children[0].comments).toBeUndefined();
    expect(children[1].comments).toBeUndefined();
  });

  it("makes a comment separated from the following node only by whitespace a leading comment", () => {
    const { ast, options, children, comments } = build("a /*c*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("treats open parentheses in the gap as part of the gap", () => {
    const { ast, options, children, comments } = build("a /*c*/ ( b");
    // "(" is not tokenised as a node, so the gap is " ( "
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("makes a comment trailing when the gap to the following node contains other characters", () => {
    const { ast, options, children, comments } = build("a /*c*/ , b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
  });

  it("makes consecutive tied comments all leading when only whitespace separates them", () => {
    const { ast, options, children, comments } = build("a /*1*/ /*2*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.leading === true)).toBe(true);
  });

  it("splits tied comments into trailing and leading at the first non-gap", () => {
    const { ast, options, children, comments } = build("a /*1*/ , /*2*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toEqual([comments[1]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("makes all tied comments trailing when the last comment is not adjacent to the following node", () => {
    const { ast, options, children, comments } = build("a /*1*/ /*2*/ , b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toEqual([comments[0], comments[1]]);
    expect(b.comments).toBeUndefined();
    expect(comments.every((c) => c.trailing === true)).toBe(true);
  });

  it("uses printer.isGap when provided", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, options, children, comments } = build("a /*c*/ , b", { isGap });
    attachComments(ast, options);
    const [a, b] = children;
    expect(isGap).toHaveBeenCalled();
    expect(isGap.mock.calls[0][0]).toBe(" , ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("falls back to the default check when isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, children, comments } = build("a /*c*/ b", { isGap });
    attachComments(ast, options);
    expect(children[1].comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("respects isGap returning false even for whitespace-only gaps", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, children, comments } = build("a /*c*/ b", { isGap });
    attachComments(ast, options);
    expect(children[0].comments).toEqual([comments[0]]);
    expect(children[1].comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, options, children, comments } = build("a /*1*/ b /*2*/ c");
    attachComments(ast, options);
    const [a, b, c] = children;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(c.comments).toEqual([comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("keeps comments on a node sorted by position", () => {
    const { ast, options, children, comments } = build("a /*1*/ b /*2*/, c");
    attachComments(ast, options);
    const [, b] = children;
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].trailing).toBe(true);
  });

  it("does not leave tie bookkeeping on the comments after attaching", () => {
    const { ast, options, comments } = build("a /*c*/ b");
    attachComments(ast, options);
    expect(comments[0].precedingNode).toBeUndefined();
    expect(comments[0].followingNode).toBeUndefined();
    expect(comments[0].enclosingNode).toBeUndefined();
  });
});
