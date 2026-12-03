import { describe, it, expect, jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function makeNode(text, name, type = "Identifier") {
  const start = text.indexOf(name);
  if (start === -1) {
    throw new Error(`"${name}" not in text`);
  }
  return { type, name, start, end: start + name.length };
}

function makeComment(text, value) {
  const start = text.indexOf(value);
  if (start === -1) {
    throw new Error(`"${value}" not in text`);
  }
  return { type: "Block", value, start, end: start + value.length };
}

function makeOptions(text, printerExtras = {}) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      getCommentChildNodes: (node) => node.children ?? [],
      getVisitorKeys: (node) => (node.type === "Root" ? ["children"] : []),
      ...printerExtras,
    },
  };
}

function setup(text, nodeNames, commentValues, printerExtras) {
  const children = nodeNames.map((n) => makeNode(text, n));
  const comments = commentValues.map((c) => makeComment(text, c));
  const ast = {
    type: "Root",
    start: 0,
    end: text.length,
    children,
    comments,
  };
  const options = makeOptions(text, printerExtras);
  return { ast, children, comments, options };
}

describe("breakTies (via attachComments)", () => {
  it("attaches a tied comment as leading of the following node when gap is whitespace", () => {
    const text = "AAA /* c */ BBB";
    const {
      ast,
      children: [a, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"]);
    attachComments(ast, options);
    expect(b.comments).toEqual([c]);
    expect(c.leading).toBe(true);
    expect(c.trailing).toBe(false);
    expect(a.comments).toBeUndefined();
  });

  it("attaches a tied comment as trailing of the preceding node when gap has other characters", () => {
    const text = "AAA /* c */ + BBB";
    const {
      ast,
      children: [a, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"]);
    attachComments(ast, options);
    expect(a.comments).toEqual([c]);
    expect(c.trailing).toBe(true);
    expect(c.leading).toBe(false);
    expect(b.comments).toBeUndefined();
  });

  it("allows open parentheses in the gap", () => {
    const text = "AAA /* c */ ( ( BBB";
    const {
      ast,
      children: [a, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"]);
    attachComments(ast, options);
    expect(b.comments).toEqual([c]);
    expect(a.comments).toBeUndefined();
  });

  it("makes all consecutive tied comments leading when all gaps are whitespace", () => {
    const text = "AAA /* c1 */ /* c2 */ BBB";
    const {
      ast,
      children: [a, b],
      comments: [c1, c2],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c1 */", "/* c2 */"]);
    attachComments(ast, options);
    expect(b.comments).toEqual([c1, c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("splits ties into trailing and leading at the first broken gap", () => {
    const text = "AAA /* c1 */ + /* c2 */ BBB";
    const {
      ast,
      children: [a, b],
      comments: [c1, c2],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c1 */", "/* c2 */"]);
    attachComments(ast, options);
    expect(a.comments).toEqual([c1]);
    expect(c1.trailing).toBe(true);
    expect(b.comments).toEqual([c2]);
    expect(c2.leading).toBe(true);
  });

  it("makes all tied comments trailing when the gap right before the following node is broken", () => {
    const text = "AAA /* c1 */ /* c2 */ + BBB";
    const {
      ast,
      children: [a, b],
      comments: [c1, c2],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c1 */", "/* c2 */"]);
    attachComments(ast, options);
    expect(a.comments).toEqual([c1, c2]);
    expect(b.comments).toBeUndefined();
  });

  it("uses printer.isGap when provided", () => {
    const text = "AAA /* c */ + BBB";
    const isGap = jest.fn((gap) => /^[\s+]*$/.test(gap));
    const {
      ast,
      children: [a, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"], { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(isGap.mock.calls[0][0]).toBe(" + ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(b.comments).toEqual([c]);
    expect(a.comments).toBeUndefined();
  });

  it("uses printer.isGap returning false to make comment trailing even for whitespace gap", () => {
    const text = "AAA /* c */ BBB";
    const isGap = jest.fn(() => false);
    const {
      ast,
      children: [a, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"], { isGap });
    attachComments(ast, options);
    expect(a.comments).toEqual([c]);
    expect(b.comments).toBeUndefined();
  });

  it("falls back to the default check when isGap returns undefined", () => {
    const text = "AAA /* c */ BBB";
    const isGap = jest.fn(() => undefined);
    const {
      ast,
      children: [, b],
      comments: [c],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c */"], { isGap });
    attachComments(ast, options);
    expect(b.comments).toEqual([c]);
  });

  it("breaks ties separately when the following node changes", () => {
    const text = "AAA /* c1 */ BBB /* c2 */ CCC";
    const {
      ast,
      children: [a, b, c],
      comments: [c1, c2],
      options,
    } = setup(text, ["AAA", "BBB", "CCC"], ["/* c1 */", "/* c2 */"]);
    attachComments(ast, options);
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([c1]);
    expect(c.comments).toEqual([c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
  });

  it("does not treat a comment with only a preceding node as a tie", () => {
    const text = "AAA /* c */";
    const {
      ast,
      children: [a],
      comments: [c],
      options,
    } = setup(text, ["AAA"], ["/* c */"]);
    attachComments(ast, options);
    expect(a.comments).toEqual([c]);
    expect(c.trailing).toBe(true);
  });

  it("removes comments from the ast and cleans temporary properties", () => {
    const text = "AAA /* c */ BBB";
    const { ast, comments, options } = setup(
      text,
      ["AAA", "BBB"],
      ["/* c */"],
    );
    attachComments(ast, options);
    expect(ast.comments).toBeUndefined();
    expect(comments[0].precedingNode).toBeUndefined();
    expect(comments[0].followingNode).toBeUndefined();
    expect(comments[0].enclosingNode).toBeUndefined();
  });

  it("keeps comments sorted by position on the nodes", () => {
    const text = "AAA /* c1 */ /* c2 */ + /* c3 */ BBB";
    const {
      ast,
      children: [a, b],
      comments: [c1, c2, c3],
      options,
    } = setup(text, ["AAA", "BBB"], ["/* c1 */", "/* c2 */", "/* c3 */"]);
    attachComments(ast, options);
    expect(a.comments).toEqual([c1, c2]);
    expect(b.comments).toEqual([c3]);
    expect(a.comments[0].start).toBeLessThan(a.comments[1].start);
  });
});
