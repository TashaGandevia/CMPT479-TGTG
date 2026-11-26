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

  it("stores all states in expandedStates", () => {
    const states = ["first", "second", "third"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["first", "second", "third"]);
  });

  it("defaults break to false and id to undefined without options", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
    expect(result.id).toBeUndefined();
  });

  it("passes shouldBreak option through as break", () => {
    const result = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(result.break).toBe(true);
  });

  it("passes id option through", () => {
    const id = Symbol("group-id");
    const result = conditionalGroup(["a", "b"], { id });
    expect(result.id).toBe(id);
  });

  it("overrides expandedStates provided in options with states", () => {
    const states = ["a", "b"];
    const result = conditionalGroup(states, { expandedStates: ["x", "y"] });
    expect(result.expandedStates).toBe(states);
    expect(result.contents).toBe("a");
  });

  it("works with array docs as states", () => {
    const states = [["a", "b"], ["c"]];
    const result = conditionalGroup(states);
    expect(result.contents).toBe(states[0]);
    expect(result.expandedStates).toBe(states);
  });

  it("works with a single state", () => {
    const states = ["only"];
    const result = conditionalGroup(states);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toEqual(["only"]);
  });

  it("does not mutate the options object", () => {
    const options = { shouldBreak: true };
    conditionalGroup(["a", "b"], options);
    expect(options).toEqual({ shouldBreak: true });
  });
});
