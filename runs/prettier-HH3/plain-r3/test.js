import { conditionalGroup } from "../src/document/builders/group.js";
import { DOC_TYPE_GROUP } from "../src/document/builders/types.js";

describe("conditionalGroup", () => {
  it("returns a group doc", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.type).toBe(DOC_TYPE_GROUP);
  });

  it("uses the first state as contents", () => {
    const doc = conditionalGroup(["first", "second", "third"]);
    expect(doc.contents).toBe("first");
  });

  it("stores all states as expandedStates", () => {
    const states = ["first", "second", "third"];
    const doc = conditionalGroup(states);
    expect(doc.expandedStates).toBe(states);
    expect(doc.expandedStates).toEqual(["first", "second", "third"]);
  });

  it("defaults break to false when no options are given", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.break).toBe(false);
  });

  it("has an undefined id when no options are given", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.id).toBeUndefined();
  });

  it("respects the shouldBreak option", () => {
    const doc = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(doc.break).toBe(true);
    expect(doc.contents).toBe("a");
    expect(doc.expandedStates).toEqual(["a", "b"]);
  });

  it("passes through the id option", () => {
    const id = Symbol("group-id");
    const doc = conditionalGroup(["a", "b"], { id });
    expect(doc.id).toBe(id);
  });

  it("works with a single state", () => {
    const doc = conditionalGroup(["only"]);
    expect(doc.contents).toBe("only");
    expect(doc.expandedStates).toEqual(["only"]);
  });

  it("works with array docs as states", () => {
    const states = [["a", "b"], ["c"], "d"];
    const doc = conditionalGroup(states);
    expect(doc.contents).toBe(states[0]);
    expect(doc.expandedStates).toBe(states);
  });

  it("works with nested group docs as states", () => {
    const inner = conditionalGroup(["x", "y"]);
    const doc = conditionalGroup([inner, "z"]);
    expect(doc.contents).toBe(inner);
    expect(doc.expandedStates).toEqual([inner, "z"]);
  });

  it("overrides expandedStates provided in options with states", () => {
    const states = ["a", "b"];
    const doc = conditionalGroup(states, { expandedStates: ["x", "y"] });
    expect(doc.expandedStates).toBe(states);
    expect(doc.contents).toBe("a");
  });

  it("does not mutate the options object", () => {
    const options = { shouldBreak: true };
    conditionalGroup(["a", "b"], options);
    expect(options).toEqual({ shouldBreak: true });
  });

  it("does not mutate the states array", () => {
    const states = ["a", "b", "c"];
    conditionalGroup(states);
    expect(states).toEqual(["a", "b", "c"]);
  });
});
