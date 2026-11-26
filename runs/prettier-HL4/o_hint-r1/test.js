import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: "hi" };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides pre-existing trailing/leading flags", () => {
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

  it("appends to an existing comments array, preserving order", () => {
    const existing = { value: "existing", leading: false, trailing: true };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "new" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
    // existing comment is untouched
    expect(existing.leading).toBe(false);
    expect(existing.trailing).toBe(true);
  });

  it("marks the comment as not printed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("returns undefined", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    expect(addLeadingComment(node, comment)).toBeUndefined();
  });

  it("handles multiple comments added to the same node", () => {
    const node = { type: "Program" };
    const a = { value: "a" };
    const b = { value: "b" };

    addLeadingComment(node, a);
    addLeadingComment(node, b);

    expect(node.comments).toEqual([a, b]);
    expect(a.leading).toBe(true);
    expect(b.leading).toBe(true);
  });

  it("does not modify other properties of the node", () => {
    const node = { type: "Identifier", name: "foo" };

    addLeadingComment(node, { value: "x" });

    expect(node.type).toBe("Identifier");
    expect(node.name).toBe("foo");
  });
});
