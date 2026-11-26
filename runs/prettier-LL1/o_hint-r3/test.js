import { attachComments } from "../src/main/comments/attach.js";
import { addLeadingComment } from "../src/main/comments/utilities.js";

function parse(text) {
  const body = [];
  const comments = [];
  const regex = /\/\*(.*?)\*\/|[a-z]\w*/g;
  let match;
  while ((match = regex.exec(text))) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].startsWith("/*")) {
      comments.push({ type: "Block", value: match[1], start, end });
    } else {
      body.push({ type: "Identifier", name: match[0], start, end });
    }
  }
  return { type: "Root", body, comments, start: 0, end: text.length };
}

function run(text, printerOverrides = {}) {
  const ast = parse(text);
  const printer = {
    canAttachComment: (node) => node.type !== "Block",
    isBlockComment: (node) => node.type === "Block",
    getVisitorKeys: (node) => (node.type === "Root" ? ["body"] : []),
    getCommentChildNodes: (node) => node.body,
    ...printerOverrides,
  };
  const options = {
    originalText: text,
    parser: "test",
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer,
  };
  attachComments(ast, options);
  return ast;
}

const values = (node) => (node.comments ?? []).map((c) => c.value.trim());

describe("breakTies (via attachComments)", () => {
  it("makes a comment leading of the following node when the gap is only whitespace", () => {
    const ast = run("a /* c */ b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual([]);
    expect(values(b)).toEqual(["c"]);
    expect(b.comments[0].leading).toBe(true);
    expect(b.comments[0].trailing).toBe(false);
  });

  it("makes a comment trailing of the preceding node when the gap contains other characters", () => {
    const ast = run("a /* c */ , b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual(["c"]);
    expect(a.comments[0].trailing).toBe(true);
    expect(a.comments[0].leading).toBe(false);
    expect(values(b)).toEqual([]);
  });

  it("treats open parentheses in the gap as whitespace", () => {
    const ast = run("a /* c */ ( b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual([]);
    expect(values(b)).toEqual(["c"]);
  });

  it("does not treat closing parentheses in the gap as whitespace", () => {
    const ast = run("a /* c */ ) b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual(["c"]);
    expect(values(b)).toEqual([]);
  });

  it("makes multiple tied comments all leading when all gaps are whitespace", () => {
    const ast = run("a /* c1 */ /* c2 */ b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual([]);
    expect(values(b)).toEqual(["c1", "c2"]);
    expect(b.comments.every((c) => c.leading)).toBe(true);
  });

  it("splits tied comments into trailing and leading at the first broken gap", () => {
    const ast = run("a /* c1 */ , /* c2 */ b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual(["c1"]);
    expect(a.comments[0].trailing).toBe(true);
    expect(values(b)).toEqual(["c2"]);
    expect(b.comments[0].leading).toBe(true);
  });

  it("makes all tied comments trailing when the gap before the following node is broken", () => {
    const ast = run("a /* c1 */ /* c2 */ , b");
    const [a, b] = ast.body;
    expect(values(a)).toEqual(["c1", "c2"]);
    expect(a.comments.every((c) => c.trailing)).toBe(true);
    expect(values(b)).toEqual([]);
  });

  it("breaks ties separately when the following node changes", () => {
    const ast = run("a /* c1 */ b /* c2 */ c");
    const [a, b, c] = ast.body;
    expect(values(a)).toEqual([]);
    expect(values(b)).toEqual(["c1"]);
    expect(b.comments[0].leading).toBe(true);
    expect(values(c)).toEqual(["c2"]);
    expect(c.comments[0].leading).toBe(true);
  });

  it("breaks ties separately with a mix of trailing and leading results", () => {
    const ast = run("a /* c1 */ , b /* c2 */ c");
    const [a, b, c] = ast.body;
    expect(values(a)).toEqual(["c1"]);
    expect(a.comments[0].trailing).toBe(true);
    expect(values(b)).toEqual([]);
    expect(values(c)).toEqual(["c2"]);
    expect(c.comments[0].leading).toBe(true);
  });

  it("uses printer.isGap when it returns a boolean", () => {
    const isGap = jestFn((gap) => /^[\s,]*$/.test(gap));
    const ast = run("a /* c */ , b", { isGap });
    const [a, b] = ast.body;
    expect(isGap).toHaveBeenCalled();
    expect(values(a)).toEqual([]);
    expect(values(b)).toEqual(["c"]);
  });

  it("passes the gap text to printer.isGap", () => {
    const isGap = jestFn(() => true);
    run("a /* c */ , b", { isGap });
    expect(isGap.calls[0][0]).toBe(" , ");
  });

  it("lets printer.isGap reject a whitespace-only gap", () => {
    const ast = run("a /* c */ b", { isGap: () => false });
    const [a, b] = ast.body;
    expect(values(a)).toEqual(["c"]);
    expect(a.comments[0].trailing).toBe(true);
    expect(values(b)).toEqual([]);
  });

  it("falls back to the default check when printer.isGap returns undefined", () => {
    const ast1 = run("a /* c */ b", { isGap: () => undefined });
    expect(values(ast1.body[1])).toEqual(["c"]);
    expect(values(ast1.body[0])).toEqual([]);

    const ast2 = run("a /* c */ , b", { isGap: () => undefined });
    expect(values(ast2.body[0])).toEqual(["c"]);
    expect(values(ast2.body[1])).toEqual([]);
  });

  it("sorts comments on the nodes by position after breaking ties", () => {
    // The handler attaches c2 first (during the loop), then breakTies adds c1.
    let ast;
    const handler = (...args) => {
      const comment = args[0].comment ?? args[0];
      if (comment.value.trim() === "c2") {
        addLeadingComment(ast.body[1], comment);
        return true;
      }
      return false;
    };
    const text = "a /* c1 */ /* c2 */ b";
    ast = parse(text);
    const printer = {
      canAttachComment: (node) => node.type !== "Block",
      isBlockComment: (node) => node.type === "Block",
      getVisitorKeys: (node) => (node.type === "Root" ? ["body"] : []),
      getCommentChildNodes: (node) => node.body,
      handleComments: { remaining: handler },
    };
    attachComments(ast, {
      originalText: text,
      parser: "test",
      locStart: (node) => node.start,
      locEnd: (node) => node.end,
      printer,
    });
    expect(values(ast.body[1])).toEqual(["c1", "c2"]);
  });

  it("does nothing special when there are no tied comments", () => {
    const ast = run("a b");
    expect(ast.body[0].comments).toBeUndefined();
    expect(ast.body[1].comments).toBeUndefined();
  });
});

function jestFn(impl) {
  const fn = (...args) => {
    fn.calls.push(args);
    return impl(...args);
  };
  fn.calls = [];
  const wrapper = new Proxy(fn, {
    get(target, prop) {
      return target[prop];
    },
  });
  // Minimal replacement for jest.fn that supports toHaveBeenCalled-like checks.
  wrapper.mock = { calls: fn.calls };
  return makeCallable(fn);
}

function makeCallable(fn) {
  // Make `expect(fn).toHaveBeenCalled()` work by using a real jest mock.
  // eslint-disable-next-line no-undef
  const mock = jest.fn(fn);
  mock.calls = fn.calls;
  return mock;
}
