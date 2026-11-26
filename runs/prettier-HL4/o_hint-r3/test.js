import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: " hi " };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("returns undefined", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentLine", value: " hi" };

    expect(addLeadingComment(node, comment)).toBeUndefined();
  });

  it("creates the comments array on the node when missing and attaches the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentLine", value: " hi" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to an existing comments array, preserving order", () => {
    const existing = { type: "CommentLine", value: " first", leading: true };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { type: "CommentLine", value: " second" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("reuses the same comments array instance", () => {
    const comments = [];
    const node = { type: "Identifier", name: "foo", comments };
    const comment = { type: "CommentLine", value: " c" };

    addLeadingComment(node, comment);

    expect(node.comments).toBe(comments);
    expect(comments).toEqual([comment]);
  });

  it("sets printed to false on the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentLine", value: " c", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("overrides previous leading/trailing flags", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = {
      type: "CommentLine",
      value: " c",
      leading: false,
      trailing: true,
    };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("adds a string nodeDescription to the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentLine", value: " c" };

    addLeadingComment(node, comment);

    expect(typeof comment.nodeDescription).toBe("string");
  });

  it("supports adding multiple leading comments to the same node", () => {
    const node = { type: "ExpressionStatement" };
    const a = { type: "CommentLine", value: " a" };
    const b = { type: "CommentBlock", value: " b " };

    addLeadingComment(node, a);
    addLeadingComment(node, b);

    expect(node.comments).toEqual([a, b]);
    expect(a.leading).toBe(true);
    expect(b.leading).toBe(true);
    expect(a.trailing).toBe(false);
    expect(b.trailing).toBe(false);
  });

  it("does not modify other properties of the node", () => {
    const node = { type: "Identifier", name: "foo", extra: 42 };
    const comment = { type: "CommentLine", value: " c" };

    addLeadingComment(node, comment);

    expect(node.type).toBe("Identifier");
    expect(node.name).toBe("foo");
    expect(node.extra).toBe(42);
  });
});
