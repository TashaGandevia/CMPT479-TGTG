import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: "hi" };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides a previously set trailing flag", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", leading: false, trailing: true };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("creates the comments array on the node and adds the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "a" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to existing comments preserving order", () => {
    const existing = { value: "existing" };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "new" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("handles multiple leading comments on the same node", () => {
    const node = { type: "Identifier", name: "foo" };
    const c1 = { value: "1" };
    const c2 = { value: "2" };

    addLeadingComment(node, c1);
    addLeadingComment(node, c2);

    expect(node.comments).toEqual([c1, c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
  });

  it("marks the comment as not yet printed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "a", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("does not return a value", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "a" };

    expect(addLeadingComment(node, comment)).toBeUndefined();
  });
});
