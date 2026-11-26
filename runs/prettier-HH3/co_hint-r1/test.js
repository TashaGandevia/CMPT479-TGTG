import { describe, it, expect } from "@jest/globals";
import { conditionalGroup } from "../src/document/builders/group.js";
import { DOC_TYPE_GROUP } from "../src/document/builders/types.js";

describe("conditionalGroup", () => {
  it("creates a group doc", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.type).toBe(DOC_TYPE_GROUP);
  });

  it("uses the first state as contents", () => {
    const result = conditionalGroup(["first", "second", "third"]);
    expect(result.contents).toBe("first");
  });

  it("uses an array first state as contents", () => {
    const first = ["a", "b"];
    const result = conditionalGroup([first, "other"]);
    expect(result.contents).toBe(first);
  });

  it("stores all states as expandedStates", () => {
    const states = ["a", "b", "c"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["a", "b", "c"]);
  });

  it("defaults break to false and id to undefined without options", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
    expect(result.id).toBeUndefined();
  });

  it("works with a single state", () => {
    const result = conditionalGroup(["only"]);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toEqual(["only"]);
  });

  it("respects shouldBreak option", () => {
    const result = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(result.break).toBe(true);
  });

  it("passes the id option through", () => {
    const id = Symbol("group-id");
    const result = conditionalGroup(["a", "b"], { id });
    expect(result.id).toBe(id);
  });

  it("overrides expandedStates provided in options", () => {
    const states = ["a", "b"];
    const result = conditionalGroup(states, { expandedStates: ["x", "y"] });
    expect(result.expandedStates).toBe(states);
    expect(result.contents).toBe("a");
  });

  it("does not mutate the options object", () => {
    const options = { shouldBreak: true };
    conditionalGroup(["a", "b"], options);
    expect(options).toEqual({ shouldBreak: true });
  });

  it("does not mutate the states array", () => {
    const states = ["a", "b"];
    conditionalGroup(states);
    expect(states).toEqual(["a", "b"]);
  });
});
