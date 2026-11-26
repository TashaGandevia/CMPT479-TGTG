import { describe, it, expect, jest } from "@jest/globals";
import { attachComments } from "../src/main/comments/attach.js";

function buildCase(text, nodeNames, commentTexts, printerOverrides = {}) {
  const nodes = nodeNames.map((name) => {
    const start = text.indexOf(name);
    return { type: "Identifier", name, start, end: start + name.length };
  });
  const comments = commentTexts.map((c) => {
    const start = text.indexOf(c);
    return { type: "Block", value: c, start, end: start + c.length };
  });
  const ast = { type: "Root", body: nodes, comments: [...comments] };
  const options = {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      canAttachComment: (node) => Boolean(node.type) && node.type !== "Block",
      isBlockComment: (comment) => comment.type === "Block",
      getCommentChildNodes: (node) => node.body ?? [],
      getVisitorKeys: (node) => (node.type === "Root" ? ["body"] : []),
      ...printerOverrides,
    },
  };
  return { ast, nodes, comments, options };
}

describe("breakTies via attachComments", () => {
  it("does nothing special when there are no comments", () => {
    const { ast, options } = buildCase("aa bb", ["aa", "bb"], []);
    expect(() => attachComments(ast, options)).not.toThrow();
  });

  it("makes a comment leading for the following node when the gap is whitespace", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ bb",
      ["aa", "bb"],
      ["/* c1 */"],
    );
    attachComments(ast, options);
    const [aa, bb] = nodes;
    expect(bb.comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[0].trailing).toBe(false);
    expect(aa.comments).toBeUndefined();
  });

  it("treats open parentheses in the gap as part of the gap", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ ( bb",
      ["aa", "bb"],
      ["/* c1 */"],
    );
    attachComments(ast, options);
    expect(nodes[1].comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
    expect(nodes[0].comments).toBeUndefined();
  });

  it("makes a comment trailing for the preceding node when the gap has other characters", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ , bb",
      ["aa", "bb"],
      ["/* c1 */"],
    );
    attachComments(ast, options);
    expect(nodes[0].comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[0].leading).toBe(false);
    expect(nodes[1].comments).toBeUndefined();
  });

  it("splits tied comments at the first non-gap separator", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ , /* c2 */ bb",
      ["aa", "bb"],
      ["/* c1 */", "/* c2 */"],
    );
    attachComments(ast, options);
    expect(nodes[0].comments).toEqual([comments[0]]);
    expect(nodes[1].comments).toEqual([comments[1]]);
    expect(comments[0].trailing).toBe(true);
    expect(comments[1].leading).toBe(true);
  });

  it("makes all tied comments leading when only whitespace separates them", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ /* c2 */ bb",
      ["aa", "bb"],
      ["/* c1 */", "/* c2 */"],
    );
    attachComments(ast, options);
    expect(nodes[1].comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.leading && !c.trailing)).toBe(true);
    expect(nodes[0].comments).toBeUndefined();
  });

  it("makes all tied comments trailing when the last gap is not valid", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ /* c2 */ , bb",
      ["aa", "bb"],
      ["/* c1 */", "/* c2 */"],
    );
    attachComments(ast, options);
    expect(nodes[0].comments).toEqual([comments[0], comments[1]]);
    expect(comments.every((c) => c.trailing && !c.leading)).toBe(true);
    expect(nodes[1].comments).toBeUndefined();
  });

  it("uses printer.isGap when provided, receiving the gap text and options", () => {
    const isGap = jest.fn(() => false);
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ bb",
      ["aa", "bb"],
      ["/* c1 */"],
      { isGap },
    );
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalledWith(" ", options);
    expect(nodes[0].comments).toEqual([comments[0]]);
    expect(comments[0].trailing).toBe(true);
  });

  it("lets isGap accept gaps that the default would reject", () => {
    const isGap = jest.fn((gap) => /^[\s,]*$/.test(gap));
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ , bb",
      ["aa", "bb"],
      ["/* c1 */"],
      { isGap },
    );
    attachComments(ast, options);
    expect(nodes[1].comments).toEqual([comments[0]]);
    expect(comments[0].leading).toBe(true);
  });

  it("falls back to the default check when isGap returns undefined", () => {
    const isGap = jest.fn(() => undefined);
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ bb",
      ["aa", "bb"],
      ["/* c1 */"],
      { isGap },
    );
    attachComments(ast, options);
    expect(isGap).toHaveBeenCalled();
    expect(nodes[1].comments).toEqual([comments[0]]);
  });

  it("breaks ties separately when the following node changes", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ bb /* c2 */ , cc",
      ["aa", "bb", "cc"],
      ["/* c1 */", "/* c2 */"],
    );
    attachComments(ast, options);
    const [aa, bb, cc] = nodes;
    expect(aa.comments).toBeUndefined();
    expect(cc.comments).toBeUndefined();
    expect(bb.comments).toEqual([comments[0], comments[1]]);
    expect(comments[0].leading).toBe(true);
    expect(comments[1].trailing).toBe(true);
  });

  it("keeps node comments sorted by position", () => {
    const { ast, nodes, comments, options } = buildCase(
      "aa /* c1 */ /* c2 */ /* c3 */ bb",
      ["aa", "bb"],
      ["/* c1 */", "/* c2 */", "/* c3 */"],
    );
    attachComments(ast, options);
    expect(nodes[1].comments).toEqual(comments);
  });
});
