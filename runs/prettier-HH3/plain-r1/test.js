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

  it("uses an array doc as first state contents by reference", () => {
    const first = ["a", "b"];
    const result = conditionalGroup([first, "c"]);
    expect(result.contents).toBe(first);
  });

  it("sets expandedStates to the given states array", () => {
    const states = ["first", "second"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["first", "second"]);
  });

  it("does not break by default", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
  });

  it("works when options is undefined", () => {
    const result = conditionalGroup(["a"], undefined);
    expect(result.contents).toBe("a");
    expect(result.expandedStates).toEqual(["a"]);
    expect(result.id).toBeUndefined();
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

  it("does not allow options to override expandedStates", () => {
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

  it("works with a single state", () => {
    const states = ["only"];
    const result = conditionalGroup(states);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toBe(states);
  });
});
