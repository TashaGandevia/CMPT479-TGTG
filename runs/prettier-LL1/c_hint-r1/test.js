import { describe, it, expect } from "@jest/globals";
import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function createPrinter(extra = {}) {
  return {
    canAttachComment: (node) => node.type !== "Block",
    getCommentChildNodes: (node) => node.children ?? [],
    getVisitorKeys: (node) => (node.type === "Root" ? ["children"] : []),
    isBlockComment: (node) => node.type === "Block",
    ...extra,
  };
}

function build(text, printerExtra) {
  const children = [];
  // single-letter identifiers (a-z) outside comments are nodes
  const commentRegex = /\/\*.*?\*\//g;
  const comments = [];
  let match;
  while ((match = commentRegex.exec(text)) !== null) {
    comments.push({
      type: "Block",
      value: match[0].slice(2, -2),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  const masked = text.replace(commentRegex, (m) => " ".repeat(m.length));
  const idRegex = /[a-z]/g;
  while ((match = idRegex.exec(masked)) !== null) {
    children.push({
      type: "Identifier",
      name: match[0],
      start: match.index,
      end: match.index + 1,
    });
  }
  const ast = {
    type: "Root",
    start: 0,
    end: text.length,
    children,
    comments,
  };
  const options = {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: createPrinter(printerExtra),
  };
  return { ast, options, children, comments };
}

const values = (node) => (node.comments ?? []).map((c) => c.value);

describe("breakTies via attachComments", () => {
  it("makes a comment leading of the following node when gap is whitespace", () => {
    const { ast, options, children, comments } = build("a /*c*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("makes a comment trailing of the preceding node when gap has other characters", () => {
    const { ast, options, children, comments } = build("a /*c*/ , b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(values(a)).toEqual(["c"]);
    expect(b.comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
  });

  it("treats open parentheses in the gap as whitespace", () => {
    const { ast, options, children, comments } = build("a /*c*/ ( b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
  });

  it("does not treat closing parentheses as gap", () => {
    const { ast, options, children } = build("a /*c*/ ) b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(values(a)).toEqual(["c"]);
    expect(b.comments).toBeUndefined();
  });

  it("makes all tied comments leading when all gaps are whitespace", () => {
    const { ast, options, children } = build("a /*1*/ /*2*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1", "2"]);
  });

  it("makes all tied comments trailing when the last gap is not blank", () => {
    const { ast, options, children } = build("a /*1*/ /*2*/ , b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(values(a)).toEqual(["1", "2"]);
    expect(b.comments).toBeUndefined();
  });

  it("splits tied comments into trailing and leading at the first broken gap", () => {
    const { ast, options, children, comments } = build("a /*1*/ , /*2*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(values(a)).toEqual(["1"]);
    expect(values(b)).toEqual(["2"]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("only the contiguous run next to the following node becomes leading", () => {
    const { ast, options, children } = build("a /*1*/ /*2*/ , /*3*/ /*4*/ b");
    attachComments(ast, options);
    const [a, b] = children;
    expect(values(a)).toEqual(["1", "2"]);
    expect(values(b)).toEqual(["3", "4"]);
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, options, children } = build("a /*1*/ b /*2*/ c");
    attachComments(ast, options);
    const [a, b, c] = children;
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1"]);
    expect(values(c)).toEqual(["2"]);
  });

  it("breaks ties separately with mixed outcomes for different node pairs", () => {
    const { ast, options, children } = build("a /*1*/ , b /*2*/ c");
    attachComments(ast, options);
    const [a, b, c] = children;
    expect(values(a)).toEqual(["1"]);
    expect(b.comments).toBeUndefined();
    expect(values(c)).toEqual(["2"]);
  });

  it("uses printer.isGap when provided, receiving the gap text and options", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, options, children } = build("a /*c*/ , b", { isGap });
    attachComments(ast, options);
    const [a, b] = children;
    expect(isGap).toHaveBeenCalledWith(" , ", options);
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["c"]);
  });

  it("printer.isGap returning false forces trailing even for whitespace gaps", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, children } = build("a /*c*/ b", { isGap });
    attachComments(ast, options);
    const [a, b] = children;
    expect(isGap).toHaveBeenCalled();
    expect(values(a)).toEqual(["c"]);
    expect(b.comments).toBeUndefined();
  });

  it("falls back to default regex when isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, children } = build("a /*c*/ b", { isGap });
    attachComments(ast, options);
    const [a, b] = children;
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["c"]);
  });

  it("calls isGap for each examined gap, stopping at the first failure", () => {
    const isGap = jest.fn((gap) => /^[\s(]*$/.test(gap));
    const { ast, options } = build("a /*1*/ , /*2*/ /*3*/ b", { isGap });
    attachComments(ast, options);
    // gaps examined: after 3, after 2, after 1 (fails)
    expect(isGap).toHaveBeenCalledTimes(3);
    expect(isGap.mock.calls.map((c) => c[0])).toEqual([" ", " ", " , "]);
  });

  it("keeps comments on a node sorted by position", () => {
    const { ast, options, children } = build("a /*1*/ /*2*/ /*3*/ b");
    attachComments(ast, options);
    const [, b] = children;
    expect(values(b)).toEqual(["1", "2", "3"]);
    const starts = b.comments.map((c) => c.start);
    expect([...starts].sort((x, y) => x - y)).toEqual(starts);
  });

  it("removes comments from the ast and cleans up temporary properties", () => {
    const { ast, options, comments } = build("a /*c*/ b");
    attachComments(ast, options);
    expect(ast.comments).toBeUndefined();
    expect(comments[0].precedingNode).toBeUndefined();
    expect(comments[0].followingNode).toBeUndefined();
  });
});
