import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: " hi " };

    const result = addLeadingComment(node, comment);

    expect(result).toBeUndefined();
    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides pre-existing leading/trailing flags", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = {
      type: "CommentLine",
      value: " x",
      leading: false,
      trailing: true,
    };

    addLeadingComment(node, comment);

    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("attaches the comment to node.comments, creating the array if needed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: "a" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to existing comments without removing them", () => {
    const existing = { type: "CommentBlock", value: "old" };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { type: "CommentBlock", value: "new" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("marks the comment as not yet printed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: "a", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("handles multiple comments added in order", () => {
    const node = { type: "Identifier", name: "foo" };
    const c1 = { type: "CommentBlock", value: "1" };
    const c2 = { type: "CommentBlock", value: "2" };

    addLeadingComment(node, c1);
    addLeadingComment(node, c2);

    expect(node.comments).toEqual([c1, c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
  });
});
