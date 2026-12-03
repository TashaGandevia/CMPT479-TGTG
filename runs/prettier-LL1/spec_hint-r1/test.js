import { describe, it, expect, jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function build(text, printerExtras = {}) {
  const stripped = text.replaceAll(/\/\*[\S\s]*?\*\//g, (m) =>
    " ".repeat(m.length),
  );
  const nodes = [...stripped.matchAll(/[A-Z_a-z]\w*/g)].map((m) => ({
    type: "Identifier",
    name: m[0],
    start: m.index,
    end: m.index + m[0].length,
  }));
  const comments = [...text.matchAll(/\/\*[\S\s]*?\*\//g)].map((m) => ({
    type: "Block",
    value: m[0].slice(2, -2),
    start: m.index,
    end: m.index + m[0].length,
  }));
  const ast = {
    type: "Root",
    start: 0,
    end: text.length,
    body: nodes,
    comments,
  };
  const options = {
    parser: "babel",
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      getVisitorKeys: (node) => (node.type === "Root" ? ["body"] : []),
      ...printerExtras,
    },
  };
  return { ast, nodes, comments, options };
}

const names = (list) => (list ?? []).map((c) => c.value.trim());

describe("breakTies (via attachComments)", () => {
  it("does nothing when there are no comments", () => {
    const { ast, nodes, options } = build("a b");
    ast.comments = [];
    attachComments(ast, options);
    expect(nodes[0].comments).toBeUndefined();
    expect(nodes[1].comments).toBeUndefined();
  });

  it("makes a comment leading when the gap to the following node is whitespace", () => {
    const { ast, nodes, comments, options } = build("a /* c */ b");
    attachComments(ast, options);
    expect(nodes[0].comments).toBeUndefined();
    expect(names(nodes[1].comments)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
  });

  it("makes a comment trailing when the gap contains other characters", () => {
    const { ast, nodes, comments, options } = build("a /* c */ + b");
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["c"]);
    expect(nodes[1].comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
  });

  it("treats open parentheses as part of a gap", () => {
    const { ast, nodes, comments, options } = build("a /* c */ ( b");
    attachComments(ast, options);
    expect(nodes[0].comments).toBeUndefined();
    expect(names(nodes[1].comments)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
  });

  it("makes several consecutive comments leading, keeping source order", () => {
    const { ast, nodes, options } = build("a /* c1 */ /* c2 */ b");
    attachComments(ast, options);
    expect(nodes[0].comments).toBeUndefined();
    expect(names(nodes[1].comments)).toEqual(["c1", "c2"]);
    expect(nodes[1].comments.every((c) => c.leading)).toBe(true);
  });

  it("makes all comments trailing when the last one is separated from the following node", () => {
    const { ast, nodes, options } = build("a /* c1 */ /* c2 */ + b");
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["c1", "c2"]);
    expect(nodes[0].comments.every((c) => c.trailing)).toBe(true);
    expect(nodes[1].comments).toBeUndefined();
  });

  it("splits tied comments into trailing and leading at the break", () => {
    const { ast, nodes, comments, options } = build("a /* c1 */ + /* c2 */ b");
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["c1"]);
    expect(names(nodes[1].comments)).toEqual(["c2"]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("a non-gap between comments makes earlier comments trailing", () => {
    const { ast, nodes, options } = build("a /* c1 */ /* c2 */ + /* c3 */ b");
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["c1", "c2"]);
    expect(names(nodes[1].comments)).toEqual(["c3"]);
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, nodes, options } = build("a /* x */ b /* y */ c");
    attachComments(ast, options);
    expect(nodes[0].comments).toBeUndefined();
    expect(names(nodes[1].comments)).toEqual(["x"]);
    expect(names(nodes[2].comments)).toEqual(["y"]);
    expect(nodes[1].comments[0].leading).toBe(true);
    expect(nodes[2].comments[0].leading).toBe(true);
  });

  it("handles separate tie groups with trailing results", () => {
    const { ast, nodes, options } = build("a /* x */ + b /* y */ , c");
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["x"]);
    expect(names(nodes[1].comments)).toEqual(["y"]);
    expect(nodes[1].comments[0].trailing).toBe(true);
    expect(nodes[2].comments).toBeUndefined();
  });

  it("uses printer.isGap when provided", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, nodes, comments, options } = build("a /* c */ , b", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(isGap.mock.calls[0][0]).toBe(" , ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(nodes[0].comments).toBeUndefined();
    expect(names(nodes[1].comments)).toEqual(["c"]);
    expect(comments[0].leading).toBe(true);
  });

  it("falls back to the default check when isGap returns nullish", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, nodes, options } = build("a /* c */ b", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(names(nodes[1].comments)).toEqual(["c"]);
  });

  it("respects a custom isGap returning false", () => {
    const isGap = jest.fn(() => false);
    const { ast, nodes, comments, options } = build("a /* c */ b", { isGap });
    attachComments(ast, options);
    expect(names(nodes[0].comments)).toEqual(["c"]);
    expect(nodes[1].comments).toBeUndefined();
    expect(comments[0].trailing).toBe(true);
  });

  it("passes the text between comment end and following node start to isGap", () => {
    const gaps = [];
    const isGap = (gap) => {
      gaps.push(gap);
      return true;
    };
    const { ast, options } = build("a /* c1 */  /* c2 */ b", { isGap });
    attachComments(ast, options);
    // iterates backwards: c2's gap first, then c1's gap up to c2's start
    expect(gaps).toEqual([" ", "  "]);
  });
});
