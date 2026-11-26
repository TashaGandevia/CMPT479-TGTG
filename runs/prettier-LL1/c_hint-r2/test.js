import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function buildAst(text) {
  const body = [];
  const comments = [];
  const regex = /\/\*(\d)\*\/|([a-z])/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[1] !== undefined) {
      comments.push({ type: "Block", value: match[1], start, end });
    } else {
      body.push({ type: "Id", name: match[2], start, end });
    }
  }
  return {
    type: "Program",
    start: 0,
    end: text.length,
    body,
    comments,
  };
}

function buildOptions(text, printerOverrides = {}) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type !== "Block",
      getVisitorKeys: (node) => (node.type === "Program" ? ["body"] : []),
      getCommentChildNodes: (node) => node.body ?? [],
      isBlockComment: (comment) => comment.type === "Block",
      ...printerOverrides,
    },
  };
}

function run(text, printerOverrides) {
  const ast = buildAst(text);
  const options = buildOptions(text, printerOverrides);
  attachComments(ast, options);
  const byName = Object.fromEntries(ast.body.map((n) => [n.name, n]));
  return { ast, byName, options };
}

const values = (node) => (node.comments ?? []).map((c) => c.value);

describe("breakTies (via attachComments)", () => {
  it("makes a comment leading for the following node when the gap is only whitespace", () => {
    const { byName } = run("a /*1*/ b");
    expect(values(byName.b)).toEqual(["1"]);
    expect(byName.b.comments[0].leading).toBe(true);
    expect(byName.b.comments[0].trailing).toBe(false);
    expect(byName.a.comments).toBeUndefined();
  });

  it("makes a comment trailing for the preceding node when the gap has other characters", () => {
    const { byName } = run("a /*1*/ , b");
    expect(values(byName.a)).toEqual(["1"]);
    expect(byName.a.comments[0].trailing).toBe(true);
    expect(byName.a.comments[0].leading).toBe(false);
    expect(byName.b.comments).toBeUndefined();
  });

  it("treats open parentheses as valid gap content", () => {
    const { byName } = run("a /*1*/ ( b");
    expect(values(byName.b)).toEqual(["1"]);
    expect(byName.a.comments).toBeUndefined();
  });

  it("does not treat closing parentheses as valid gap content", () => {
    const { byName } = run("a /*1*/ ) b");
    expect(values(byName.a)).toEqual(["1"]);
    expect(byName.b.comments).toBeUndefined();
  });

  it("attaches several adjacent comments all as leading", () => {
    const { byName } = run("a /*1*/ /*2*/ b");
    expect(values(byName.b)).toEqual(["1", "2"]);
    expect(byName.b.comments.every((c) => c.leading)).toBe(true);
    expect(byName.a.comments).toBeUndefined();
  });

  it("attaches several adjacent comments all as trailing", () => {
    const { byName } = run("a /*1*/ /*2*/ , b");
    expect(values(byName.a)).toEqual(["1", "2"]);
    expect(byName.a.comments.every((c) => c.trailing)).toBe(true);
    expect(byName.b.comments).toBeUndefined();
  });

  it("splits ties into trailing and leading at the first broken gap", () => {
    const { byName } = run("a /*1*/ , /*2*/ b");
    expect(values(byName.a)).toEqual(["1"]);
    expect(byName.a.comments[0].trailing).toBe(true);
    expect(values(byName.b)).toEqual(["2"]);
    expect(byName.b.comments[0].leading).toBe(true);
  });

  it("splits ties in the middle of a longer run", () => {
    const { byName } = run("a /*1*/ /*2*/ , /*3*/ /*4*/ b");
    expect(values(byName.a)).toEqual(["1", "2"]);
    expect(values(byName.b)).toEqual(["3", "4"]);
  });

  it("breaks ties separately when the following node changes", () => {
    const { byName } = run("a /*1*/ b /*2*/ c");
    expect(values(byName.b)).toEqual(["1"]);
    expect(byName.b.comments[0].leading).toBe(true);
    expect(values(byName.c)).toEqual(["2"]);
    expect(byName.c.comments[0].leading).toBe(true);
    expect(byName.a.comments).toBeUndefined();
  });

  it("handles separate tie groups with different outcomes", () => {
    const { byName } = run("a /*1*/ , b /*2*/ c");
    expect(values(byName.a)).toEqual(["1"]);
    expect(byName.a.comments[0].trailing).toBe(true);
    expect(values(byName.c)).toEqual(["2"]);
    expect(byName.c.comments[0].leading).toBe(true);
  });

  it("uses printer.isGap when provided, overriding the default check", () => {
    const isGap = jest.fn(() => true);
    const { byName } = run("a /*1*/ , b", { isGap });
    expect(isGap).toHaveBeenCalled();
    expect(values(byName.b)).toEqual(["1"]);
    expect(byName.a.comments).toBeUndefined();
  });

  it("passes the gap text and options to printer.isGap", () => {
    const isGap = jest.fn(() => false);
    const { options, byName } = run("a /*1*/ b", { isGap });
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(isGap.mock.calls[0][0]).toBe(" ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    // isGap false => trailing comment
    expect(values(byName.a)).toEqual(["1"]);
    expect(byName.b.comments).toBeUndefined();
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { byName } = run("a /*1*/ b", { isGap });
    expect(isGap).toHaveBeenCalled();
    expect(values(byName.b)).toEqual(["1"]);

    const isGap2 = jest.fn(() => undefined);
    const res = run("a /*1*/ , b", { isGap: isGap2 });
    expect(values(res.byName.a)).toEqual(["1"]);
  });

  it("stops checking gaps once one fails (iterates backwards)", () => {
    const isGap = jest.fn((gap) => gap.trim() === "");
    run("a /*1*/ , /*2*/ b", { isGap });
    // comment 2 is checked first (passes), then comment 1 (fails) and stops
    expect(isGap).toHaveBeenCalledTimes(2);
    expect(isGap.mock.calls[0][0]).toBe(" ");
    expect(isGap.mock.calls[1][0]).toBe(" , ");
  });

  it("keeps comments sorted by position on the nodes", () => {
    const { byName } = run("a /*1*/ /*2*/ /*3*/ b");
    expect(values(byName.b)).toEqual(["1", "2", "3"]);
  });

  it("does not throw and attaches nothing when there are no comments", () => {
    const { byName } = run("a b");
    expect(byName.a.comments).toBeUndefined();
    expect(byName.b.comments).toBeUndefined();
  });
});
