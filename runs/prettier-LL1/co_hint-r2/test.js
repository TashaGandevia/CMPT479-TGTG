import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function createPrinter(extra = {}) {
  return {
    canAttachComment: (node) => node && node.type && node.type !== "Block",
    getCommentChildNodes: (node) => node.children || [],
    getVisitorKeys: (node) => (node && node.children ? ["children"] : []),
    ...extra,
  };
}

function build(text, printerExtra = {}) {
  const children = [...text.matchAll(/[A-Z]/g)].map((m) => ({
    type: "Id",
    name: m[0],
    start: m.index,
    end: m.index + 1,
  }));
  const comments = [...text.matchAll(/\/\*\d+\*\//g)].map((m) => ({
    type: "Block",
    value: m[0].slice(2, -2),
    start: m.index,
    end: m.index + m[0].length,
  }));
  const ast = {
    type: "Root",
    start: 0,
    end: text.length,
    children,
    comments,
  };
  const options = {
    originalText: text,
    parser: "test",
    locStart: (n) => n.start,
    locEnd: (n) => n.end,
    printer: createPrinter(printerExtra),
  };
  const byName = Object.fromEntries(children.map((c) => [c.name, c]));
  return { ast, options, byName, comments };
}

const values = (node) => (node.comments || []).map((c) => c.value);

describe("breakTies via attachComments", () => {
  it("does nothing when there are no comments", () => {
    const { ast, options, byName } = build("A B");
    attachComments(ast, options);
    expect(byName.A.comments).toBeUndefined();
    expect(byName.B.comments).toBeUndefined();
  });

  it("makes a comment leading for the following node when the gap is whitespace", () => {
    const { ast, options, byName } = build("A /*1*/ B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual([]);
    expect(values(byName.B)).toEqual(["1"]);
    const c = byName.B.comments[0];
    expect(c.leading).toBe(true);
    expect(c.trailing).toBe(false);
  });

  it("allows open parentheses in the gap", () => {
    const { ast, options, byName } = build("A /*1*/ (( B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual([]);
    expect(values(byName.B)).toEqual(["1"]);
  });

  it("makes a comment trailing for the preceding node when the gap has other characters", () => {
    const { ast, options, byName } = build("A /*1*/ , B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1"]);
    expect(values(byName.B)).toEqual([]);
    const c = byName.A.comments[0];
    expect(c.trailing).toBe(true);
    expect(c.leading).toBe(false);
  });

  it("treats a closing parenthesis in the gap as a non-gap", () => {
    const { ast, options, byName } = build("A /*1*/ ) B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1"]);
    expect(values(byName.B)).toEqual([]);
  });

  it("makes all tied comments leading when every gap is whitespace", () => {
    const { ast, options, byName } = build("A /*1*/ /*2*/ /*3*/ B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual([]);
    expect(values(byName.B)).toEqual(["1", "2", "3"]);
    for (const c of byName.B.comments) {
      expect(c.leading).toBe(true);
    }
  });

  it("makes all tied comments trailing when the gap before the following node is not whitespace", () => {
    const { ast, options, byName } = build("A /*1*/ /*2*/ , B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1", "2"]);
    expect(values(byName.B)).toEqual([]);
    for (const c of byName.A.comments) {
      expect(c.trailing).toBe(true);
    }
  });

  it("splits tied comments into trailing and leading at the first non-gap", () => {
    const { ast, options, byName } = build("A /*1*/ , /*2*/ /*3*/ B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1"]);
    expect(values(byName.B)).toEqual(["2", "3"]);
    expect(byName.A.comments[0].trailing).toBe(true);
    expect(byName.B.comments.every((c) => c.leading)).toBe(true);
  });

  it("only breaks at the last non-gap when there are several", () => {
    const { ast, options, byName } = build("A /*1*/ , /*2*/ , /*3*/ B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1", "2"]);
    expect(values(byName.B)).toEqual(["3"]);
  });

  it("breaks ties separately for different following nodes", () => {
    const { ast, options, byName } = build("A /*1*/ B /*2*/ C");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual([]);
    expect(values(byName.B)).toEqual(["1"]);
    expect(values(byName.C)).toEqual(["2"]);
  });

  it("handles separate tie groups with mixed outcomes", () => {
    const { ast, options, byName } = build("A /*1*/ , B /*2*/ C");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1"]);
    expect(values(byName.B)).toEqual(["2"]);
    expect(byName.B.comments[0].leading).toBe(true);
    expect(byName.C.comments).toBeUndefined();
  });

  it("uses printer.isGap when it returns a boolean", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, options, byName } = build("A /*1*/ , B", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap).toHaveBeenCalledWith(" , ", options);
    expect(values(byName.A)).toEqual([]);
    expect(values(byName.B)).toEqual(["1"]);
  });

  it("lets printer.isGap return false for a whitespace-only gap", () => {
    const isGap = jest.fn(() => false);
    const { ast, options, byName } = build("A /*1*/ B", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalledWith(" ", options);
    expect(values(byName.A)).toEqual(["1"]);
    expect(values(byName.B)).toEqual([]);
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, options, byName } = build("A /*1*/ B /*2*/ , C", { isGap });
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(values(byName.B)).toEqual(["1"]);
    expect(values(byName.B).includes("2")).toBe(false);
    expect(values(byName.C)).toEqual([]);
  });

  it("passes the gap computed against the previous comment start when checking earlier comments", () => {
    const isGap = jest.fn(() => true);
    const { ast, options, byName } = build("A /*1*/ /*2*/ B", { isGap });
    attachComments(ast, options);
    // iterates backwards: first the gap after comment 2, then after comment 1
    expect(isGap.mock.calls.map((c) => c[0])).toEqual([" ", " "]);
    expect(values(byName.B)).toEqual(["1", "2"]);
  });

  it("keeps comments sorted by position on the nodes", () => {
    const { ast, options, byName } = build("A /*1*/ /*2*/ , /*3*/ B");
    attachComments(ast, options);
    expect(values(byName.A)).toEqual(["1", "2"]);
    expect(values(byName.B)).toEqual(["3"]);
    const starts = byName.A.comments.map((c) => c.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
});
