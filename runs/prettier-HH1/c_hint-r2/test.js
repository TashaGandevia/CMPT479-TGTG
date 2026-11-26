import { printCommentsSeparately } from "../src/main/comments/print.js";

const printedCommentsSymbol = Symbol.for("printedComments");

function createPath(node) {
  const stack = [node];
  let index;
  const path = {
    get node() {
      return stack[stack.length - 1];
    },
    get index() {
      return index;
    },
    get parent() {
      return stack.length > 1 ? stack[stack.length - 2] : null;
    },
    each(callback, ...names) {
      const array = stack[stack.length - 1][names[0]] || [];
      array.forEach((child, i) => {
        stack.push(child);
        const previous = index;
        index = i;
        callback(path, i, array);
        index = previous;
        stack.pop();
      });
    },
    map(callback, ...names) {
      const array = stack[stack.length - 1][names[0]] || [];
      return array.map((child, i) => {
        stack.push(child);
        const previous = index;
        index = i;
        const result = callback(path, i, array);
        index = previous;
        stack.pop();
        return result;
      });
    },
  };
  return path;
}

function createOptions(originalText) {
  return {
    originalText,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: (path) => path.node.value,
      isBlockComment: (comment) => comment.type === "Block",
    },
    [printedCommentsSymbol]: new Set(),
  };
}

function isEmptyDoc(doc) {
  return (
    doc === undefined ||
    doc === "" ||
    (Array.isArray(doc) && doc.length === 0)
  );
}

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier" };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions("foo"),
      undefined,
    );
    expect(Object.keys(result).sort()).toEqual(["leading", "trailing"]);
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Identifier" };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions("foo"),
      undefined,
    );
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
  });

  it("prints leading comments in the leading part only", () => {
    const text = "// hi\nfoo";
    const comment = {
      type: "Line",
      value: "// hi",
      start: 0,
      end: 5,
      leading: true,
      trailing: false,
      printed: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions(text),
      undefined,
    );
    expect(JSON.stringify(result.leading)).toContain("// hi");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("prints trailing comments in the trailing part only", () => {
    const text = "foo // bye";
    const comment = {
      type: "Line",
      value: "// bye",
      start: 4,
      end: 10,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions(text),
      undefined,
    );
    expect(JSON.stringify(result.trailing)).toContain("// bye");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(comment.printed).toBe(true);
  });

  it("splits a mix of leading and trailing comments", () => {
    const text = "/* a */ foo // b";
    const leading = {
      type: "Block",
      value: "/* a */",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
    };
    const trailing = {
      type: "Line",
      value: "// b",
      start: 12,
      end: 16,
      leading: false,
      trailing: true,
    };
    const node = { type: "Identifier", comments: [leading, trailing] };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions(text),
      undefined,
    );
    const leadingStr = JSON.stringify(result.leading);
    const trailingStr = JSON.stringify(result.trailing);
    expect(leadingStr).toContain("/* a */");
    expect(leadingStr).not.toContain("// b");
    expect(trailingStr).toContain("// b");
    expect(trailingStr).not.toContain("/* a */");
  });

  it("does not print dangling comments (neither leading nor trailing)", () => {
    const text = "foo /* d */";
    const comment = {
      type: "Block",
      value: "/* d */",
      start: 4,
      end: 11,
      leading: false,
      trailing: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const result = printCommentsSeparately(
      createPath(node),
      createOptions(text),
      undefined,
    );
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBeFalsy();
  });
});
