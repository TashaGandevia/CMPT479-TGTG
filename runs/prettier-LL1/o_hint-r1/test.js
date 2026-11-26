import { describe, it, expect, jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function createInput(text, printerOverrides = {}) {
  const comments = [];
  const blanked = text.replace(/\/\*[\s\S]*?\*\//g, (match, offset) => {
    comments.push({
      type: "Block",
      value: match.slice(2, -2),
      start: offset,
      end: offset + match.length,
    });
    return " ".repeat(match.length);
  });

  const body = [];
  for (const match of blanked.matchAll(/[a-z]+/g)) {
    body.push({
      type: "Identifier",
      name: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  const ast = {
    type: "Program",
    start: 0,
    end: text.length,
    body,
    comments,
  };

  const options = {
    originalText: text,
    parser: "babel",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      isBlockComment: (node) => node.type === "Block",
      getCommentChildNodes: (node) => (node.type === "Program" ? node.body : []),
      getVisitorKeys: (node) => (node.type === "Program" ? ["body"] : []),
      ...printerOverrides,
    },
  };

  return { ast, options, comments, body };
}

describe("breakTies (via attachComments)", () => {
  it("attaches a tied comment as leading to the following node when the gap is whitespace", () => {
    const { ast, options, comments, body } = createInput("a /* c */ b");
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("attaches a tied comment as trailing to the preceding node when the gap has other characters", () => {
    const { ast, options, comments, body } = createInput("a /* c */ , b");
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toBeUndefined();
    expect(comments[0].leading).toBe(false);
    expect(comments[0].trailing).toBe(true);
  });

  it("treats open parentheses in the gap as part of the whitespace", () => {
    const { ast, options, comments, body } = createInput("a /* c */ ( b");
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("makes all consecutive comments leading when every gap is whitespace", () => {
    const { ast, options, comments, body } = createInput("a /* 1 */ /* 2 */ b");
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.leading)).toBe(true);
  });

  it("makes all comments trailing when the gap before the following node is broken after the last comment", () => {
    const { ast, options, comments, body } = createInput(
      "a /* 1 */ /* 2 */ , b",
    );
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toEqual([comments[0], comments[1]]);
    expect(b.comments).toBeUndefined();
    expect(comments.every((c) => c.trailing)).toBe(true);
  });

  it("splits ties into trailing and leading comments at the first broken gap", () => {
    const { ast, options, comments, body } = createInput(
      "a /* 1 */ , /* 2 */ b",
    );
    attachComments(ast, options);

    const [a, b] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toEqual([comments[1]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, options, comments, body } = createInput("a /* 1 */ b /* 2 */ c");
    attachComments(ast, options);

    const [a, b, c] = body;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(c.comments).toEqual([comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("keeps comments sorted by position on a node that receives comments from multiple tie groups", () => {
    const { ast, options, comments, body } = createInput(
      "a /* 1 */ b /* 2 */ , /* 3 */ c",
    );
    attachComments(ast, options);

    const [a, b, c] = body;
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(c.comments).toEqual([comments[2]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].trailing).toBe(true);
    expect(comments[2].leading).toBe(true);
  });

  it("uses printer.isGap when provided, receiving the gap text and options", () => {
    const isGap = jest.fn(() => true);
    const { ast, options, comments, body } = createInput("a /* c */ , b", {
      isGap,
    });
    attachComments(ast, options);

    const [a, b] = body;
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap).toHaveBeenCalledWith(" , ", options);
    expect(a.comments).toBeUndefined();
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("lets printer.isGap reject a whitespace-only gap", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, comments, body } = createInput("a /* c */ b", {
      isGap,
    });
    attachComments(ast, options);

    const [a, b] = body;
    expect(isGap).toHaveBeenCalled();
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
  });

  it("falls back to the default gap check when isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, comments, body } = createInput("a /* c */ b", {
      isGap,
    });
    attachComments(ast, options);

    const [, b] = body;
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("does nothing special when there are no comments", () => {
    const { ast, options, body } = createInput("a b");
    expect(() => attachComments(ast, options)).not.toThrow();
    expect(body[0].comments).toBeUndefined();
    expect(body[1].comments).toBeUndefined();
  });
});
