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

  it("attaches the comment to node.comments, creating the array if needed", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to an existing comments array preserving order", () => {
    const existing = { value: "first", leading: false, trailing: true };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "second" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("marks the comment as not printed and describes the node", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
    expect(typeof comment.nodeDescription).toBe("string");
    expect(comment.nodeDescription).toContain("Identifier");
  });

  it("returns undefined", () => {
    const node = { type: "Identifier" };
    const comment = { value: "x" };

    expect(addLeadingComment(node, comment)).toBeUndefined();
  });

  it("can add multiple comments to the same node", () => {
    const node = { type: "Identifier" };
    const a = { value: "a" };
    const b = { value: "b" };

    addLeadingComment(node, a);
    addLeadingComment(node, b);

    expect(node.comments).toEqual([a, b]);
    expect(a.leading).toBe(true);
    expect(b.leading).toBe(true);
  });
});
