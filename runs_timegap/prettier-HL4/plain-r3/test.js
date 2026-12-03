import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: "hello" };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides pre-existing leading/trailing flags", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", leading: false, trailing: true };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("creates the comments array on the node when missing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to existing comments, preserving order", () => {
    const existing = { value: "first", leading: false, trailing: true };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "second" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
    // existing comment untouched
    expect(existing.leading).toBe(false);
    expect(existing.trailing).toBe(true);
  });

  it("marks the comment as not printed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("sets a string node description on the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(typeof comment.nodeDescription).toBe("string");
    expect(comment.nodeDescription).toContain("Identifier");
  });

  it("supports adding multiple leading comments to the same node", () => {
    const node = { type: "Identifier", name: "foo" };
    const a = { value: "a" };
    const b = { value: "b" };

    addLeadingComment(node, a);
    addLeadingComment(node, b);

    expect(node.comments).toEqual([a, b]);
    expect(a.leading).toBe(true);
    expect(b.leading).toBe(true);
  });

  it("returns undefined", () => {
    const node = { type: "Identifier", name: "foo" };
    expect(addLeadingComment(node, { value: "x" })).toBeUndefined();
  });
});
