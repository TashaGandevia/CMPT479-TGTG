import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function build(text, printerOverrides = {}) {
  const nodes = [];
  const comments = [];
  const regex = /\/\*[\s\S]*?\*\/|[A-Za-z]\w*/g;
  let match;
  while ((match = regex.exec(text))) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].startsWith("/*")) {
      comments.push({
        type: "Block",
        value: match[0].slice(2, -2),
        start,
        end,
      });
    } else {
      nodes.push({ type: "Identifier", name: match[0], start, end });
    }
  }
  const ast = {
    type: "Program",
    body: nodes,
    comments,
    start: 0,
    end: text.length,
  };
  const options = {
    originalText: text,
    parser: "babel",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      getVisitorKeys: (node) => (node.type === "Program" ? ["body"] : []),
      getCommentChildNodes: (node) =>
        node.type === "Program" ? node.body : [],
      ...printerOverrides,
    },
  };
  return { ast, options, nodes, comments };
}

const values = (node) => (node.comments ?? []).map((c) => c.value);

describe("breakTies (via attachComments)", () => {
  it("attaches all tied comments as leading comments when gaps are whitespace only", () => {
    const { ast, options, nodes } = build("a /*1*/ /*2*/ b");
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1", "2"]);
    for (const comment of b.comments) {
      expect(comment.leading).toBe(true);
      expect(comment.trailing).toBe(false);
    }
  });

  it("splits ties into trailing and leading when a gap contains non-whitespace", () => {
    const { ast, options, nodes } = build("a /*1*/ + /*2*/ b");
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(values(a)).toEqual(["1"]);
    expect(a.comments[0].trailing).toBe(true);
    expect(a.comments[0].leading).toBe(false);
    expect(values(b)).toEqual(["2"]);
    expect(b.comments[0].leading).toBe(true);
  });

  it("treats open parentheses in the gap as acceptable for leading comments", () => {
    const { ast, options, nodes } = build("a /*1*/ ( b");
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1"]);
    expect(b.comments[0].leading).toBe(true);
  });

  it("makes all comments trailing when the gap before the following node is not a gap", () => {
    const { ast, options, nodes } = build("a /*1*/ /*2*/ + b");
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(values(a)).toEqual(["1", "2"]);
    for (const comment of a.comments) {
      expect(comment.trailing).toBe(true);
    }
    expect(b.comments).toBeUndefined();
  });

  it("uses printer.isGap when provided and passes gap and options", () => {
    const isGap = jest.fn(() => true);
    const { ast, options, nodes } = build("a /*1*/ + /*2*/ b", { isGap });
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(isGap).toHaveBeenCalled();
    expect(isGap.mock.calls[0][0]).toBe(" ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(isGap.mock.calls.some(([gap]) => gap === " + ")).toBe(true);
    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1", "2"]);
  });

  it("makes comments trailing when printer.isGap returns false", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, nodes } = build("a /*1*/ /*2*/ b", { isGap });
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(values(a)).toEqual(["1", "2"]);
    expect(b.comments).toBeUndefined();
    // stops at the first failing gap
    expect(isGap).toHaveBeenCalledTimes(1);
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, nodes } = build("a /*1*/ /*2*/ b", { isGap });
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1", "2"]);
  });

  it("breaks ties separately for comments with different following nodes", () => {
    const { ast, options, nodes } = build("a /*1*/ b /*2*/ c");
    const [a, b, c] = nodes;
    attachComments(ast, options);

    expect(a.comments).toBeUndefined();
    expect(values(b)).toEqual(["1"]);
    expect(b.comments[0].leading).toBe(true);
    expect(values(c)).toEqual(["2"]);
    expect(c.comments[0].leading).toBe(true);
  });

  it("keeps comments sorted by position on the nodes", () => {
    const { ast, options, nodes } = build("a /*1*/ /*2*/ /*3*/ + /*4*/ /*5*/ b");
    const [a, b] = nodes;
    attachComments(ast, options);

    expect(values(a)).toEqual(["1", "2", "3"]);
    expect(values(b)).toEqual(["4", "5"]);
    for (const node of [a, b]) {
      const starts = node.comments.map((c) => c.start);
      expect(starts).toEqual([...starts].sort((x, y) => x - y));
    }
  });

  it("does not attach anything to nodes when there are no comments", () => {
    const { ast, options, nodes } = build("a b");
    attachComments(ast, options);
    for (const node of nodes) {
      expect(node.comments).toBeUndefined();
    }
  });
});
