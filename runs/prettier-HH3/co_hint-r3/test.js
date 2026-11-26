import { describe, it, expect } from "@jest/globals";
import { conditionalGroup } from "../src/document/builders/group.js";
import { DOC_TYPE_GROUP } from "../src/document/builders/types.js";

describe("conditionalGroup", () => {
  it("returns a group doc", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.type).toBe(DOC_TYPE_GROUP);
  });

  it("uses the first state as contents", () => {
    const states = ["first", "second", "third"];
    const result = conditionalGroup(states);
    expect(result.contents).toBe("first");
  });

  it("uses an array first state as contents", () => {
    const first = ["x", "y"];
    const result = conditionalGroup([first, "z"]);
    expect(result.contents).toBe(first);
  });

  it("stores all states in expandedStates", () => {
    const states = ["first", "second", "third"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["first", "second", "third"]);
  });

  it("does not break by default", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
  });

  it("respects shouldBreak option", () => {
    const result = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(result.break).toBe(true);
  });

  it("passes id option through", () => {
    const id = Symbol("group-id");
    const result = conditionalGroup(["a", "b"], { id });
    expect(result.id).toBe(id);
  });

  it("has undefined id when not provided", () => {
    const result = conditionalGroup(["a"]);
    expect(result.id).toBeUndefined();
  });

  it("overrides expandedStates provided in options", () => {
    const states = ["a", "b"];
    const result = conditionalGroup(states, { expandedStates: ["other"] });
    expect(result.expandedStates).toBe(states);
    expect(result.contents).toBe("a");
  });

  it("does not mutate the options object", () => {
    const options = { shouldBreak: true };
    conditionalGroup(["a", "b"], options);
    expect(options).toEqual({ shouldBreak: true });
    expect(options.expandedStates).toBeUndefined();
  });

  it("works with a single state", () => {
    const states = ["only"];
    const result = conditionalGroup(states);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toEqual(["only"]);
  });

  it("produces the expected full shape", () => {
    const states = ["a", "b"];
    expect(conditionalGroup(states, { shouldBreak: true })).toEqual({
      type: DOC_TYPE_GROUP,
      contents: "a",
      break: true,
      expandedStates: states,
    });
  });
});
