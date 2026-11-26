import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

/**
 * Build an AST + options for a text containing identifiers (foo/bar/baz)
 * and block comments.
 */
function setup(text, printerOverrides = {}) {
  const body = [];
  for (const m of text.matchAll(/\b(?:foo|bar|baz)\b/g)) {
    body.push({
      type: "Identifier",
      name: m[0],
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  const comments = [];
  for (const m of text.matchAll(/\/\*.*?\*\//g)) {
    comments.push({
      type: "CommentBlock",
      value: m[0],
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  const ast = { type: "Root", body, comments, start: 0, end: text.length };
  const options = {
    parser: "babel",
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "CommentBlock",
      getVisitorKeys: (node) => (node.type === "Root" ? ["body"] : []),
      getCommentChildNodes: (node) => (node.type === "Root" ? node.body : []),
      ...printerOverrides,
    },
  };
  return { ast, options, body, comments };
}

const values = (list) => (list ?? []).map((c) => c.value);

describe("breakTies (via attachComments)", () => {
  it("does nothing when there are no comments", () => {
    const { ast, options, body } = setup("foo bar");
    attachComments(ast, options);
    expect(body[0].comments).toBeUndefined();
    expect(body[1].comments).toBeUndefined();
  });

  it("makes a tied comment leading when the gap is only whitespace", () => {
    const { ast, options, body, comments } = setup("foo /* x1 */ bar");
    attachComments(ast, options);
    expect(body[0].comments).toBeUndefined();
    expect(values(body[1].comments)).toEqual(["/* x1 */"]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("makes a tied comment trailing when the gap has other characters", () => {
    const { ast, options, body, comments } = setup("foo /* x1 */ + bar");
    attachComments(ast, options);
    expect(values(body[0].comments)).toEqual(["/* x1 */"]);
    expect(body[1].comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
  });

  it("treats open parentheses as part of the gap", () => {
    const { ast, options, body } = setup("foo /* x1 */ ( bar");
    attachComments(ast, options);
    expect(body[0].comments).toBeUndefined();
    expect(values(body[1].comments)).toEqual(["/* x1 */"]);
  });

  it("makes all consecutive tied comments leading when all gaps are whitespace", () => {
    const { ast, options, body } = setup("foo /* x1 */ /* x2 */ bar");
    attachComments(ast, options);
    expect(body[0].comments).toBeUndefined();
    expect(values(body[1].comments)).toEqual(["/* x1 */", "/* x2 */"]);
  });

  it("splits tied comments into trailing and leading at the first bad gap", () => {
    const { ast, options, body, comments } = setup(
      "foo /* x1 */ , /* x2 */ bar",
    );
    attachComments(ast, options);
    expect(values(body[0].comments)).toEqual(["/* x1 */"]);
    expect(values(body[1].comments)).toEqual(["/* x2 */"]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("makes all tied comments trailing if the gap before the following node is bad", () => {
    const { ast, options, body } = setup("foo /* x1 */ /* x2 */ , bar");
    attachComments(ast, options);
    expect(values(body[0].comments)).toEqual(["/* x1 */", "/* x2 */"]);
    expect(body[1].comments).toBeUndefined();
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, options, body } = setup("foo /* x1 */ bar /* x2 */ baz");
    attachComments(ast, options);
    expect(body[0].comments).toBeUndefined();
    expect(values(body[1].comments)).toEqual(["/* x1 */"]);
    expect(values(body[2].comments)).toEqual(["/* x2 */"]);
  });

  it("keeps comments sorted by position on a node that gets several", () => {
    const { ast, options, body } = setup("foo /* x1 */ bar /* x2 */ , baz");
    attachComments(ast, options);
    expect(values(body[1].comments)).toEqual(["/* x1 */", "/* x2 */"]);
    expect(body[1].comments[0].leading).toBe(true);
    expect(body[1].comments[1].trailing).toBe(true);
  });

  it("uses printer.isGap when it returns a boolean", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, options, body } = setup("foo /* x1 */ , bar", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap.mock.calls[0][0]).toBe(" , ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(body[0].comments).toBeUndefined();
    expect(values(body[1].comments)).toEqual(["/* x1 */"]);
  });

  it("treats a false result from printer.isGap as a non-gap", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, body } = setup("foo /* x1 */ bar", { isGap });
    attachComments(ast, options);
    expect(values(body[0].comments)).toEqual(["/* x1 */"]);
    expect(body[1].comments).toBeUndefined();
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, body } = setup("foo /* x1 */ bar /* x2 */ , baz", {
      isGap,
    });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(values(body[1].comments)).toEqual(["/* x1 */", "/* x2 */"]);
    expect(body[2].comments).toBeUndefined();
  });

  it("passes the gap text between comment end and following node start", () => {
    const isGap = jest.fn(() => true);
    const { ast, options } = setup("foo /* x1 */  /* x2 */ bar", { isGap });
    attachComments(ast, options);
    // Iterates backwards: first gap is after x2, then after x1 up to x2's start.
    expect(isGap.mock.calls.map((c) => c[0])).toEqual([" ", "  "]);
  });
});
