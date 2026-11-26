import { jest } from "@jest/globals";
import AstPath from "../src/common/ast-path.js";
import { printCommentsSeparately } from "../src/main/comments/print.js";

function createOptions(text) {
  return {
    originalText: text,
    locStart: (node) => node.start,
    locEnd: (node) => node.end,
    printer: {
      printComment: jest.fn((path) => path.node.value),
      isBlockComment: (comment) => comment.block === true,
    },
    [Symbol.for("printedComments")]: new Set(),
  };
}

const isEmptyDoc = (doc) =>
  doc === "" ||
  doc === undefined ||
  (Array.isArray(doc) && doc.length === 0);

const serialize = (doc) => JSON.stringify(doc) ?? "";

describe("printCommentsSeparately", () => {
  it("returns an object with leading and trailing keys", () => {
    const node = { type: "Foo", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(Object.keys(result).sort()).toEqual(["leading", "trailing"]);
  });

  it("returns empty leading and trailing docs when node has no comments", () => {
    const node = { type: "Foo", start: 0, end: 3 };
    const options = createOptions("foo");
    const result = printCommentsSeparately(new AstPath(node), options);
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(options.printer.printComment).not.toHaveBeenCalled();
  });

  it("prints a leading comment only in the leading part", () => {
    const text = "// a\nfoo";
    const comment = {
      value: "// a",
      start: 0,
      end: 4,
      leading: true,
      trailing: false,
      printed: false,
    };
    const node = { type: "Foo", start: 5, end: 8, comments: [comment] };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options);

    expect(serialize(result.leading)).toContain("// a");
    expect(isEmptyDoc(result.trailing)).toBe(true);
    expect(comment.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("prints a trailing comment only in the trailing part", () => {
    const text = "foo // b";
    const comment = {
      value: "// b",
      start: 4,
      end: 8,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Foo", start: 0, end: 3, comments: [comment] };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options);

    expect(serialize(result.trailing)).toContain("// b");
    expect(isEmptyDoc(result.leading)).toBe(true);
    expect(comment.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(1);
  });

  it("splits mixed leading and trailing comments correctly", () => {
    const text = "/* a */ foo // b";
    const lead = {
      value: "/* a */",
      start: 0,
      end: 7,
      leading: true,
      trailing: false,
      block: true,
      printed: false,
    };
    const trail = {
      value: "// b",
      start: 12,
      end: 16,
      leading: false,
      trailing: true,
      printed: false,
    };
    const node = { type: "Foo", start: 8, end: 11, comments: [lead, trail] };
    const options = createOptions(text);

    const result = printCommentsSeparately(new AstPath(node), options);

    const leadingStr = serialize(result.leading);
    const trailingStr = serialize(result.trailing);
    expect(leadingStr).toContain("/* a */");
    expect(leadingStr).not.toContain("// b");
    expect(trailingStr).toContain("// b");
    expect(trailingStr).not.toContain("/* a */");
    expect(lead.printed).toBe(true);
    expect(trail.printed).toBe(true);
    expect(options.printer.printComment).toHaveBeenCalledTimes(2);
  });
});
