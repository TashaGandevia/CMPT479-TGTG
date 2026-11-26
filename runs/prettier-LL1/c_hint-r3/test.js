import { describe, it, expect } from "@jest/globals";
import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function buildAst(text) {
  const children = [];
  for (const m of text.matchAll(/[a-z]/g)) {
    children.push({
      type: "Id",
      name: m[0],
      start: m.index,
      end: m.index + 1,
    });
  }
  const comments = [];
  for (const m of text.matchAll(/\/\*.*?\*\//g)) {
    comments.push({
      type: "Block",
      value: m[0],
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  return {
    ast: { type: "Root", start: 0, end: text.length, children, comments },
    nodes: children,
    comments,
  };
}

function run(text, printerExtras = {}) {
  const { ast, nodes, comments } = buildAst(text);
  const options = {
    originalText: text,
    locStart: (n) => n.start,
    locEnd: (n) => n.end,
    printer: {
      canAttachComment: (n) => n.type !== "Block" && n.type !== "Root",
      getCommentChildNodes: (n) => n.children ?? [],
      ...printerExtras,
    },
  };
  attachComments(ast, options);
  return { nodes, comments, options };
}

describe("breakTies (via attachComments)", () => {
  it("attaches a comment separated from the following node by whitespace as leading", () => {
    const { nodes, comments } = run("a /* 1 */ b");
    const [a, b] = nodes;
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
    expect(a.comments).toBeUndefined();
  });

  it("treats open parentheses in the gap as acceptable for leading comments", () => {
    const { nodes, comments } = run("a /* 1 */ ( b");
    const [a, b] = nodes;
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("attaches a comment as trailing when the gap contains other characters", () => {
    const { nodes, comments } = run("a /* 1 */ , b");
    const [a, b] = nodes;
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
    expect(b.comments).toBeUndefined();
  });

  it("splits tied comments into trailing and leading at the first bad gap", () => {
    const { nodes, comments } = run("a /* 1 */ , /* 2 */ b");
    const [a, b] = nodes;
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(b.comments).toEqual([comments[1]]);
    expect(comments[1].leading).toBe(true);
  });

  it("attaches all tied comments as leading when every gap is whitespace", () => {
    const { nodes, comments } = run("a /* 1 */ /* 2 */ b");
    const [a, b] = nodes;
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("attaches all tied comments as trailing when the last gap is bad", () => {
    const { nodes, comments } = run("a /* 1 */ /* 2 */ , b");
    const [a, b] = nodes;
    expect(a.comments).toEqual([comments[0], comments[1]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].trailing).toBe(true);
    expect(b.comments).toBeUndefined();
  });

  it("breaks ties separately when the following node changes", () => {
    const { nodes, comments } = run("a /* 1 */, b /* 2 */ c");
    const [a, b, c] = nodes;
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(b.comments).toBeUndefined();
    expect(c.comments).toEqual([comments[1]]);
    expect(comments[1].leading).toBe(true);
  });

  it("uses printer.isGap when it returns true for a non-whitespace gap", () => {
    const isGap = jest.fn(() => true);
    const { nodes, comments } = run("a /* 1 */ , b", { isGap });
    const [a, b] = nodes;
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap.mock.calls[0][0]).toBe(" , ");
    expect(isGap.mock.calls[0][1]).toEqual(
      expect.objectContaining({ originalText: "a /* 1 */ , b" }),
    );
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("uses printer.isGap when it returns false for a whitespace gap", () => {
    const isGap = jest.fn(() => false);
    const { nodes, comments } = run("a /* 1 */ b", { isGap });
    const [a, b] = nodes;
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(b.comments).toBeUndefined();
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { nodes, comments } = run("a /* 1 */ b", { isGap });
    const [, b] = nodes;
    expect(isGap).toHaveBeenCalled();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("stops examining gaps at the first failing one (iterating backwards)", () => {
    const isGap = jest.fn(() => false);
    run("a /* 1 */ /* 2 */ b", { isGap });
    // The first (last-comment) gap fails, so no further gaps are checked.
    expect(isGap).toHaveBeenCalledTimes(1);
  });

  it("passes the gap between the last comment and the following node first", () => {
    const gaps = [];
    const isGap = (gap) => {
      gaps.push(gap);
      return /^[\s(]*$/.test(gap);
    };
    run("a /* 1 */  /* 2 */ b", { isGap });
    expect(gaps).toEqual([" ", "  "]);
  });

  it("does not call isGap when there are no tied comments", () => {
    const isGap = jest.fn(() => true);
    const { nodes } = run("a b", { isGap });
    expect(isGap).not.toHaveBeenCalled();
    expect(nodes[0].comments).toBeUndefined();
    expect(nodes[1].comments).toBeUndefined();
  });
});
