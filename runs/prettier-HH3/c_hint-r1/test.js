import { conditionalGroup } from "../src/document/builders/group.js";
import { DOC_TYPE_GROUP } from "../src/document/builders/types.js";

describe("conditionalGroup", () => {
  it("returns a group doc", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.type).toBe(DOC_TYPE_GROUP);
  });

  it("uses the first state as contents", () => {
    const states = ["first", "second", "third"];
    const doc = conditionalGroup(states);
    expect(doc.contents).toBe("first");
  });

  it("stores all states as expandedStates", () => {
    const states = ["first", "second", "third"];
    const doc = conditionalGroup(states);
    expect(doc.expandedStates).toBe(states);
    expect(doc.expandedStates).toEqual(["first", "second", "third"]);
  });

  it("works with a single state", () => {
    const doc = conditionalGroup(["only"]);
    expect(doc.contents).toBe("only");
    expect(doc.expandedStates).toEqual(["only"]);
  });

  it("supports array docs as states", () => {
    const first = ["a", "b"];
    const second = ["c", "d"];
    const doc = conditionalGroup([first, second]);
    expect(doc.contents).toBe(first);
    expect(doc.expandedStates[1]).toBe(second);
  });

  it("does not break by default", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.break).toBe(false);
  });

  it("respects the shouldBreak option", () => {
    const doc = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(doc.break).toBe(true);
    expect(doc.expandedStates).toEqual(["a", "b"]);
  });

  it("passes the id option through", () => {
    const id = Symbol("group-id");
    const doc = conditionalGroup(["a", "b"], { id });
    expect(doc.id).toBe(id);
  });

  it("has an undefined id when none is given", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.id).toBeUndefined();
  });

  it("overrides an expandedStates option with the states argument", () => {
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
