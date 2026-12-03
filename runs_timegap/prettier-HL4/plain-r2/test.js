import { addLeadingComment } from "../src/main/comments/utilities.js";

describe("addLeadingComment", () => {
  it("marks the comment as leading and not trailing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { type: "CommentBlock", value: " hi " };
    addLeadingComment(node, comment);
    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("overrides a previous trailing flag", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", leading: false, trailing: true };
    addLeadingComment(node, comment);
    expect(comment.leading).toBe(true);
    expect(comment.trailing).toBe(false);
  });

  it("creates the comments array on the node if missing", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };
    addLeadingComment(node, comment);
    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to existing comments, preserving order", () => {
    const existing = { value: "first" };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "second" };
    addLeadingComment(node, comment);
    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("sets printed to false", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", printed: true };
    addLeadingComment(node, comment);
    expect(comment.printed).toBe(false);
  });

  it("sets a node description on the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };
    addLeadingComment(node, comment);
    expect(comment.nodeDescription).toBe("Identifier foo");
  });

  it("describes nodes without a name by type only", () => {
    const node = { type: "BlockStatement" };
    const comment = { value: "x" };
    addLeadingComment(node, comment);
    expect(comment.nodeDescription).toBe("BlockStatement");
  });

  it("returns undefined", () => {
    const node = { type: "Identifier", name: "foo" };
    expect(addLeadingComment(node, { value: "x" })).toBeUndefined();
  });
});
