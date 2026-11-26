import { describe, it, expect } from "@jest/globals";
import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function build(text, printerOverrides = {}) {
  const nodes = [];
  for (const m of text.matchAll(/[A-Z]/g)) {
    nodes.push({
      type: "Id",
      name: m[0],
      start: m.index,
      end: m.index + 1,
    });
  }
  const comments = [];
  for (const m of text.matchAll(/\/\*[^]*?\*\//g)) {
    comments.push({
      type: "Block",
      value: m[0].slice(2, -2).trim(),
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  const ast = {
    type: "Program",
    start: 0,
    end: text.length,
    children: nodes,
    comments,
  };
  const options = {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      getCommentChildNodes: (node) => node.children ?? [],
      getVisitorKeys: () => [],
      ...printerOverrides,
    },
  };
  const byName = Object.fromEntries(nodes.map((n) => [n.name, n]));
  return { ast, options, nodes: byName, comments };
}

const values = (node) => (node.comments ?? []).map((c) => c.value);

describe("breakTies (via attachComments)", () => {
  it("makes a comment leading for the following node when the gap is whitespace", () => {
    const { ast, options, nodes, comments } = build("A /* c */ B");
    attachComments(ast, options);
    expect(nodes.A.comments).toBeUndefined();
    expect(values(nodes.B)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("allows open parentheses in the gap", () => {
    const { ast, options, nodes, comments } = build("A /* c */ ( ( B");
    attachComments(ast, options);
    expect(nodes.A.comments).toBeUndefined();
    expect(values(nodes.B)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
  });

  it("makes a comment trailing for the preceding node when the gap has other characters", () => {
    const { ast, options, nodes, comments } = build("A /* c */ , B");
    attachComments(ast, options);
    expect(values(nodes.A)).toEqual(["c"]);
    expect(nodes.B.comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
  });

  it("treats a closing parenthesis in the gap as a non-gap", () => {
    const { ast, options, nodes } = build("A /* c */ ) B");
    attachComments(ast, options);
    expect(values(nodes.A)).toEqual(["c"]);
    expect(nodes.B.comments).toBeUndefined();
  });

  it("makes all consecutive comments leading when all gaps are whitespace", () => {
    const { ast, options, nodes } = build("A /* 1 */ /* 2 */ /* 3 */ B");
    attachComments(ast, options);
    expect(nodes.A.comments).toBeUndefined();
    expect(values(nodes.B)).toEqual(["1", "2", "3"]);
  });

  it("splits tied comments between trailing and leading at the first bad gap", () => {
    const { ast, options, nodes, comments } = build("A /* 1 */ , /* 2 */ B");
    attachComments(ast, options);
    expect(values(nodes.A)).toEqual(["1"]);
    expect(values(nodes.B)).toEqual(["2"]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("keeps earlier comments trailing even if later gaps are clean", () => {
    const { ast, options, nodes } = build(
      "A /* 1 */ , /* 2 */ , /* 3 */ B",
    );
    attachComments(ast, options);
    expect(values(nodes.A)).toEqual(["1", "2"]);
    expect(values(nodes.B)).toEqual(["3"]);
  });

  it("makes every tied comment trailing when the last gap is bad", () => {
    const { ast, options, nodes } = build("A /* 1 */ /* 2 */ , B");
    attachComments(ast, options);
    expect(values(nodes.A)).toEqual(["1", "2"]);
    expect(nodes.B.comments).toBeUndefined();
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, options, nodes } = build("A /* 1 */ B /* 2 */ C");
    attachComments(ast, options);
    expect(nodes.A.comments).toBeUndefined();
    expect(values(nodes.B)).toEqual(["1"]);
    expect(values(nodes.C)).toEqual(["2"]);
  });

  it("keeps comments sorted by position on nodes receiving both kinds", () => {
    const { ast, options, nodes, comments } = build("A /* 1 */ B /* 2 */ , C");
    attachComments(ast, options);
    expect(values(nodes.B)).toEqual(["1", "2"]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].trailing).toBe(true);
  });

  it("uses printer.isGap when it returns true", () => {
    const isGap = jest.fn((gap) => gap.trim() === ",");
    const { ast, options, nodes } = build("A /* c */ , B", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap.mock.calls[0][0]).toBe(" , ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(nodes.A.comments).toBeUndefined();
    expect(values(nodes.B)).toEqual(["c"]);
  });

  it("uses printer.isGap when it returns false even for whitespace gaps", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, nodes } = build("A /* c */ B", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(values(nodes.A)).toEqual(["c"]);
    expect(nodes.B.comments).toBeUndefined();
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, nodes } = build("A /* 1 */ B", { isGap });
    attachComments(ast, options);
    expect(values(nodes.B)).toEqual(["1"]);

    const second = build("A /* 1 */ , B", { isGap });
    attachComments(second.ast, second.options);
    expect(values(second.nodes.A)).toEqual(["1"]);
  });

  it("passes the exact gap text between comment end and following node", () => {
    const isGap = jest.fn(() => true);
    const { ast, options } = build("A /* 1 */   /* 2 */ (B", { isGap });
    attachComments(ast, options);
    // iterates backwards: last comment first
    expect(isGap.mock.calls[0][0]).toBe(" (");
    expect(isGap.mock.calls[1][0]).toBe("   ");
  });

  it("removes temporary tie information from comments", () => {
    const { ast, options, comments } = build("A /* c */ B");
    attachComments(ast, options);
    expect(comments[0].precedingNode).toBeUndefined();
    expect(comments[0].followingNode).toBeUndefined();
    expect(comments[0].enclosingNode).toBeUndefined();
  });

  it("does nothing for an AST without comments", () => {
    const { ast, options, nodes } = build("A B");
    attachComments(ast, options);
    expect(nodes.A.comments).toBeUndefined();
    expect(nodes.B.comments).toBeUndefined();
  });
});
