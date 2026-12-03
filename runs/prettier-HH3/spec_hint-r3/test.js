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

  it("stores the states array as expandedStates", () => {
    const states = ["first", "second"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["first", "second"]);
  });

  it("does not break by default and has undefined id", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
    expect(result.id).toBeUndefined();
  });

  it("honors shouldBreak option", () => {
    const result = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(result.break).toBe(true);
    expect(result.expandedStates).toEqual(["a", "b"]);
  });

  it("passes through the id option", () => {
    const id = Symbol("group-id");
    const result = conditionalGroup(["a", "b"], { id });
    expect(result.id).toBe(id);
  });

  it("works with a single state", () => {
    const result = conditionalGroup(["only"]);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toEqual(["only"]);
  });

  it("works with array docs as states", () => {
    const states = [["a", "b"], ["c"]];
    const result = conditionalGroup(states);
    expect(result.contents).toBe(states[0]);
    expect(result.expandedStates).toBe(states);
  });

  it("overrides an expandedStates option passed in options", () => {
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

  it("throws when states is undefined", () => {
    expect(() => conditionalGroup(undefined)).toThrow();
  });
});
