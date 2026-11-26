import { jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function build(text) {
  const body = [];
  const comments = [];
  const re = /\/\*[\s\S]*?\*\/|[A-Za-z_]\w*/g;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index;
    const end = start + m[0].length;
    if (m[0].startsWith("/*")) {
      comments.push({ type: "Block", value: m[0].slice(2, -2), start, end });
    } else {
      body.push({ type: "Identifier", name: m[0], start, end });
    }
  }
  const ast = { type: "Program", start: 0, end: text.length, body, comments };
  return { ast, body, comments };
}

function makeOptions(text, printerExtra = {}) {
  return {
    originalText: text,
    parser: "babel",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => node.type && node.type !== "Block",
      isBlockComment: (node) => node.type === "Block",
      getVisitorKeys: (node) =>
        Object.keys(node).filter((key) => key !== "comments"),
      getCommentChildNodes: (node) =>
        node.type === "Program" ? node.body : [],
      ...printerExtra,
    },
  };
}

function run(text, printerExtra) {
  const built = build(text);
  const options = makeOptions(text, printerExtra);
  attachComments(built.ast, options);
  return { ...built, options };
}

describe("breakTies (via attachComments)", () => {
  it("makes a comment leading for the following node when the gap is only whitespace", () => {
    const { body, comments } = run("a /* c */ b");
    const [a, b] = body;
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
    expect(a.comments).toBeUndefined();
  });

  it("treats open parentheses in the gap as acceptable", () => {
    const { body, comments } = run("a /* c */ ( b");
    const [a, b] = body;
    expect(b.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("makes a comment trailing for the preceding node when the gap has other characters", () => {
    const { body, comments } = run("a /* c */ , b");
    const [a, b] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
    expect(b.comments).toBeUndefined();
  });

  it("makes all consecutive comments leading when every gap is whitespace", () => {
    const { body, comments } = run("a /* c1 */ /* c2 */ b");
    const [a, b] = body;
    expect(b.comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.leading === true)).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("makes all comments trailing when the gap before the following node is not a valid gap", () => {
    const { body, comments } = run("a /* c1 */ , /* c2 */ , b");
    const [a, b] = body;
    expect(a.comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.trailing === true)).toBe(true);
    expect(b.comments).toBeUndefined();
  });

  it("splits tied comments into trailing and leading at the first broken gap", () => {
    const { body, comments } = run("a /* c1 */ , /* c2 */ b");
    const [a, b] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toEqual([comments[1]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("breaks ties separately when the following node changes", () => {
    const { body, comments } = run("a /* c1 */ b /* c2 */ c");
    const [a, b, c] = body;
    expect(b.comments).toEqual([comments[0]]);
    expect(c.comments).toEqual([comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].leading).toBe(true);
    expect(a.comments).toBeUndefined();
  });

  it("handles a mix of trailing and leading across separate tie groups", () => {
    const { body, comments } = run("a /* c1 */ , b /* c2 */ c");
    const [a, b, c] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(b.comments).toEqual([comments[1]]);
    expect(comments[1].leading).toBe(true);
    expect(c.comments).toBeUndefined();
  });

  it("calls printer.isGap from the last tied comment backwards with the gap text and options", () => {
    const isGap = jest.fn(() => true);
    const { options, comments, body } = run("a /* c1 */  /* c2 */ b", {
      isGap,
    });
    expect(isGap).toHaveBeenCalledTimes(2);
    expect(isGap.mock.calls[0][0]).toBe(" ");
    expect(isGap.mock.calls[1][0]).toBe("  ");
    expect(isGap.mock.calls[0][1]).toBe(options);
    expect(body[1].comments).toEqual([comments[0], comments[1]]);
  });

  it("stops examining gaps once isGap returns false", () => {
    const isGap = jest.fn(() => false);
    const { body, comments } = run("a /* c1 */ /* c2 */ b", { isGap });
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(body[0].comments).toEqual([comments[0], comments[1]]);
    expect(body[1].comments).toBeUndefined();
    expect(comments.every((c) => c.trailing === true)).toBe(true);
  });

  it("uses isGap result over the default whitespace check", () => {
    const { body, comments } = run("a /* c */ , b", {
      isGap: (gap) => gap.includes(","),
    });
    expect(body[1].comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("falls back to the default check when isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { body, comments } = run("a /* c1 */ b", { isGap });
    expect(isGap).toHaveBeenCalledTimes(1);
    expect(body[1].comments).toEqual([comments[0]]);

    const isGap2 = jest.fn(() => undefined);
    const second = run("a /* c1 */ , b", { isGap: isGap2 });
    expect(second.body[0].comments).toEqual([second.comments[0]]);
  });

  it("keeps comments on a node sorted by position", () => {
    const { body, comments } = run("a /* c1 */ , /* c2 */ /* c3 */ b");
    const [a, b] = body;
    expect(a.comments).toEqual([comments[0]]);
    expect(b.comments).toEqual([comments[1], comments[2]]);
    const starts = b.comments.map((c) => c.start);
    expect(starts).toEqual([...starts].sort((x, y) => x - y));
  });

  it("does not tie comments that lack a preceding or following node", () => {
    const { body, comments } = run("/* c */ a");
    expect(body[0].comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });
});
