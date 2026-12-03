import { jest } from "@jest/globals";
import { printCommentsSeparately } from "../src/main/comments/print.js";

const printedCommentsSymbol = Symbol.for("printedComments");
const commentsSymbol = Symbol.for("comments");

function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack.at(-1);
    },
    getValue() {
      return stack.at(-1);
    },
    get parent() {
      return stack.at(-2) ?? null;
    },
    each(callback, ...names) {
      let value = stack.at(-1);
      for (const name of names) {
        value = value?.[name];
      }
      if (!Array.isArray(value)) {
        return;
      }
      for (let i = 0; i < value.length; i++) {
        stack.push(value[i]);
        try {
          callback(path, i, value);
        } finally {
          stack.pop();
        }
      }
    },
    map(callback, ...names) {
      const result = [];
      path.each((p, i, v) => {
        result.push(callback(p, i, v));
      }, ...names);
      return result;
    },
    call(callback, ...names) {
      let value = stack.at(-1);
      for (const name of names) {
        value = value?.[name];
        stack.push(value);
      }
      try {
        return callback(path);
      } finally {
        for (let i = 0; i < names.length; i++) {
          stack.pop();
        }
      }
    },
  };
  return path;
}

function createOptions(text, comments = []) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: jest.fn((path) => path.node.value),
      isBlockComment: (comment) => comment.type === "Block",
    },
    [printedCommentsSymbol]: new Set(),
    [commentsSymbol]: comments,
  };
}

const isEmptyDoc = (doc) =>
  doc === "" ||
  doc === undefined ||
  doc === null ||
  (Array.isArray(doc) && doc.length === 0);

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Identifier", comments: [] };
    const options = createOptions("foo");
    const result = printCommentsSeparately(createPath(node), options, {});
    expect(result).toHaveProperty("leading");
    expect(result).toHaveProperty("trailing");
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Identifier" };
    const options = createOptions("foo");
    const result = printCommentsSeparately(createPath(node), options, {});
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment only in the leading part", () => {
    const text = "// LEAD\nfoo;";
    const comment = {
      type: "Line",
      value: "// LEAD",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
      printed: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const options = createOptions(text, [comment]);

    const result = printCommentsSeparately(createPath(node), options, {});

    expect(JSON.stringify(result.leading)).toContain("// LEAD");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const text = "foo; // TRAIL";
    const comment = {
      type: "Line",
      value: "// TRAIL",
      start: 5,
      end: 13,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Identifier", comments: [comment] };
    const options = createOptions(text, [comment]);

    const result = printCommentsSeparately(createPath(node), options, {});

    expect(JSON.stringify(result.trailing)).toContain("// TRAIL");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(comment.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("separates leading and trailing comments of the same node", () => {
    const text = "/* LEAD */ foo /* TRAIL */";
    const leading = {
      type: "Block",
      value: "/* LEAD */",
      start: 0,
      end: 10,
      leading: true,
      trailing: false,
      printed: false,
    };
    const trailing = {
      type: "Block",
      value: "/* TRAIL */",
      start: 15,
      end: 26,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Identifier", comments: [leading, trailing] };
    const options = createOptions(text, [leading, trailing]);

    const result = printCommentsSeparately(createPath(node), options, {});

    const leadingStr = JSON.stringify(result.leading);
    const trailingStr = JSON.stringify(result.trailing);
    expect(leadingStr).toContain("/* LEAD */");
    expect(leadingStr).not.toContain("/* TRAIL */");
    expect(trailingStr).toContain("/* TRAIL */");
    expect(trailingStr).not.toContain("/* LEAD */");
    expect(leading.printed).toBe(true);
    expect(trailing.printed).toBe(true);
  });

  it("prints multiple leading comments in order", () => {
    const text = "// ONE\n// TWO\nfoo;";
    const c1 = {
      type: "Line",
      value: "// ONE",
      start: 0,
      end: 6,
      leading: true,
      trailing: false,
      printed: false,
    };
    const c2 = {
      type: "Line",
      value: "// TWO",
      start: 7,
      end: 13,
      leading: true,
      trailing: false,
      printed: false,
    };
    const node = { type: "Identifier", comments: [c1, c2] };
    const options = createOptions(text, [c1, c2]);

    const result = printCommentsSeparately(createPath(node), options, {});
    const str = JSON.stringify(result.leading);

    expect(str.indexOf("// ONE")).toBeGreaterThanOrEqual(0);
    expect(str.indexOf("// TWO")).toBeGreaterThan(str.indexOf("// ONE"));
    expect(options.printer.printComment).toHaveBeenCalledTimes(2);
  });

  it("does not mark dangling comments as printed", () => {
    const text = "{ /* DANGLING */ }";
    const comment = {
      type: "Block",
      value: "/* DANGLING */",
      start: 2,
      end: 16,
      leading: false,
      trailing: false,
      printed: false,
    };
    const node = { type: "Block", comments: [comment] };
    const options = createOptions(text, [comment]);

    const result = printCommentsSeparately(createPath(node), options, {});

    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(false);
  });
});
