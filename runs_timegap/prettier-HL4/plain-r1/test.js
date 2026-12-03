import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "a" };
    const comment = { type: "CommentBlock", value: "x" };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides a pre-existing trailing flag", () => {
    const node = { type: "Identifier", name: "a" };
    const comment = { value: "x", leading: false, trailing: true };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("creates the comments array on the node when missing", () => {
    const node = { type: "Identifier", name: "a" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to an existing comments array, preserving order", () => {
    const existing = { value: "first" };
    const node = { type: "Identifier", name: "a", comments: [existing] };
    const comment = { value: "second" };
    const originalArray = node.comments;

    addLeadingComment(node, comment);

    expect(node.comments).toBe(originalArray);
    expect(node.comments).toEqual([existing, comment]);
    expect(node.comments[1]).toBe(comment);
  });

  it("marks the comment as not printed", () => {
    const node = { type: "Identifier", name: "a" };
    const comment = { value: "x", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("preserves other properties of the comment", () => {
    const node = { type: "Identifier", name: "a" };
    const comment = { type: "CommentLine", value: " hello", start: 3 };

    addLeadingComment(node, comment);

    expect(comment.type).toBe("CommentLine");
    expect(comment.value).toBe(" hello");
    expect(comment.start).toBe(3);
  });

  it("handles multiple leading comments on the same node", () => {
    const node = { type: "Identifier", name: "a" };
    const c1 = { value: "1" };
    const c2 = { value: "2" };

    addLeadingComment(node, c1);
    addLeadingComment(node, c2);

    expect(node.comments).toEqual([c1, c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
  });

  it("does not return a value", () => {
    const node = { type: "Identifier", name: "a" };
    expect(addLeadingComment(node, { value: "x" })).toBeUndefined();
  });
});
