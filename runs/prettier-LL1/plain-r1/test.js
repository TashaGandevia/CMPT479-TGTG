import { describe, it, expect } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function buildAst(text) {
  const body = [];
  let from = 0;
  for (const name of ["foo", "bar", "baz"]) {
    const start = text.indexOf(name, from);
    if (start === -1) {
      break;
    }
    const end = start + name.length;
    body.push({ type: "Identifier", name, start, end });
    from = end;
  }

  const comments = [];
  for (const match of text.matchAll(/\/\*.*?\*\//g)) {
    comments.push({
      type: "Block",
      value: match[0].slice(2, -2),
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return { ast: { type: "Program", body, start: 0, end: text.length, comments }, body, comments };
}

function run(text, printerOverrides = {}) {
  const { ast, body, comments } = buildAst(text);
  const printer = {
    canAttachComment: (node) => node.type && node.type !== "Block",
    getVisitorKeys: (node) => (node.type === "Program" ? ["body"] : []),
    getCommentChildNodes: (node) =>
      node.type === "Program" ? node.body : [],
    isBlockComment: (comment) => comment.type === "Block",
    handleComments: {},
    ...printerOverrides,
  };
  const options = {
    originalText: text,
    parser: "babel",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer,
  };
  attachComments(ast, options);
  return { ast, body, comments };
}

describe("breakTies (via attachComments)", () => {
  it("attaches a tied comment as leading when the gap to the following node is whitespace", () => {
    const { body, comments } = run("foo /* one */ bar");
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one]);
    expect(one.leading).toBe(true);
    expect(one.trailing).toBe(false);
  });

  it("attaches a tied comment as trailing when the gap contains other characters", () => {
    const { body, comments } = run("foo /* one */ + bar");
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toEqual([one]);
    expect(bar.comments).toBeUndefined();
    expect(one.trailing).toBe(true);
    expect(one.leading).toBe(false);
  });

  it("treats open parentheses in the gap as part of an unbroken gap", () => {
    const { body, comments } = run("foo /* one */ ( bar )");
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one]);
    expect(one.leading).toBe(true);
  });

  it("does not treat closing parentheses as a valid gap", () => {
    const { body, comments } = run("foo /* one */ ) bar");
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toEqual([one]);
    expect(bar.comments).toBeUndefined();
    expect(one.trailing).toBe(true);
  });

  it("makes consecutive tied comments all leading when all gaps are whitespace", () => {
    const { body, comments } = run("foo /* one */ /* two */ bar");
    const [foo, bar] = body;
    const [one, two] = comments;

    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one, two]);
    expect(one.leading).toBe(true);
    expect(two.leading).toBe(true);
  });

  it("splits tied comments into trailing and leading at the first broken gap", () => {
    const { body, comments } = run("foo /* one */ , /* two */ bar");
    const [foo, bar] = body;
    const [one, two] = comments;

    expect(foo.comments).toEqual([one]);
    expect(bar.comments).toEqual([two]);
    expect(one.trailing).toBe(true);
    expect(one.leading).toBe(false);
    expect(two.leading).toBe(true);
    expect(two.trailing).toBe(false);
  });

  it("makes all tied comments trailing when the last gap is broken", () => {
    const { body, comments } = run("foo /* one */ /* two */ , bar");
    const [foo, bar] = body;
    const [one, two] = comments;

    expect(foo.comments).toEqual([one, two]);
    expect(bar.comments).toBeUndefined();
    expect(one.trailing).toBe(true);
    expect(two.trailing).toBe(true);
  });

  it("breaks ties separately when the following node changes", () => {
    const { body, comments } = run("foo /* one */ bar /* two */ baz");
    const [foo, bar, baz] = body;
    const [one, two] = comments;

    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one]);
    expect(baz.comments).toEqual([two]);
    expect(one.leading).toBe(true);
    expect(two.leading).toBe(true);
  });

  it("handles separate tie groups with different outcomes", () => {
    const { body, comments } = run("foo /* one */ , bar /* two */ baz");
    const [foo, bar, baz] = body;
    const [one, two] = comments;

    expect(foo.comments).toEqual([one]);
    expect(one.trailing).toBe(true);
    expect(bar.comments).toEqual([two].filter(() => false));
    expect(baz.comments).toEqual([two]);
    expect(two.leading).toBe(true);
  });

  it("keeps node.comments sorted by position", () => {
    const { body, comments } = run("foo /* one */ /* two */ /* three */ bar");
    const bar = body[1];
    expect(bar.comments).toEqual(comments);
    const starts = bar.comments.map((c) => c.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });

  it("uses printer.isGap when provided, allowing otherwise-invalid gaps", () => {
    const calls = [];
    const isGap = (gap, options) => {
      calls.push([gap, options]);
      return /^[\s,]*$/.test(gap);
    };
    const { body, comments } = run("foo /* one */ , bar", { isGap });
    const [foo, bar] = body;
    const [one] = comments;

    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe(" , ");
    expect(typeof calls[0][1].locStart).toBe("function");
    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one]);
    expect(one.leading).toBe(true);
  });

  it("uses printer.isGap when provided, rejecting whitespace gaps", () => {
    const { body, comments } = run("foo /* one */ bar", {
      isGap: () => false,
    });
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toEqual([one]);
    expect(bar.comments).toBeUndefined();
    expect(one.trailing).toBe(true);
  });

  it("falls back to the default check when isGap returns undefined", () => {
    const { body, comments } = run("foo /* one */ bar", {
      isGap: () => undefined,
    });
    const [foo, bar] = body;
    const [one] = comments;

    expect(foo.comments).toBeUndefined();
    expect(bar.comments).toEqual([one]);
    expect(one.leading).toBe(true);
  });

  it("passes the gap between the comment end and the following node start to isGap", () => {
    const gaps = [];
    run("foo /* one */  /* two */   bar", {
      isGap: (gap) => {
        gaps.push(gap);
        return true;
      },
    });
    // iterates backwards: first the gap after `two`, then after `one`
    expect(gaps).toEqual(["   ", "  "]);
  });

  it("does nothing when there are no comments", () => {
    const { body } = run("foo bar");
    expect(body[0].comments).toBeUndefined();
    expect(body[1].comments).toBeUndefined();
  });
});
