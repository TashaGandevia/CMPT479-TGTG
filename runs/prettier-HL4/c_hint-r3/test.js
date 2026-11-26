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

  it("creates the comments array on the node if missing and appends the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(Array.isArray(node.comments)).toBe(true);
    expect(node.comments).toHaveLength(1);
    expect(node.comments[0]).toBe(comment);
  });

  it("appends to an existing comments array preserving order", () => {
    const existing = { value: "first" };
    const node = { type: "Identifier", name: "foo", comments: [existing] };
    const comment = { value: "second" };

    addLeadingComment(node, comment);

    expect(node.comments).toHaveLength(2);
    expect(node.comments[0]).toBe(existing);
    expect(node.comments[1]).toBe(comment);
  });

  it("sets printed to false on the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x", printed: true };

    addLeadingComment(node, comment);

    expect(comment.printed).toBe(false);
  });

  it("sets a node description on the comment", () => {
    const node = { type: "Identifier", name: "foo" };
    const comment = { value: "x" };

    addLeadingComment(node, comment);

    expect(typeof comment.nodeDescription).toBe("string");
    expect(comment.nodeDescription).toContain("Identifier");
    expect(comment.nodeDescription).toContain("foo");
  });

  it("works with multiple comments added to the same node", () => {
    const node = { type: "Program" };
    const c1 = { value: "1" };
    const c2 = { value: "2" };

    addLeadingComment(node, c1);
    addLeadingComment(node, c2);

    expect(node.comments).toEqual([c1, c2]);
    expect(c1.leading).toBe(true);
    expect(c2.leading).toBe(true);
  });

  it("returns undefined", () => {
    const node = { type: "Identifier", name: "foo" };
    expect(addLeadingComment(node, { value: "x" })).toBeUndefined();
  });
});
