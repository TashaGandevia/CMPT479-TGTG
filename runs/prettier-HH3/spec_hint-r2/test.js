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

  it("stores the states as expandedStates", () => {
    const states = ["first", "second"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["first", "second"]);
  });

  it("works with array docs as states", () => {
    const states = [["a", "b"], ["c"], "d"];
    const result = conditionalGroup(states);
    expect(result.contents).toEqual(["a", "b"]);
    expect(result.expandedStates).toHaveLength(3);
  });

  it("defaults break to false when no options are given", () => {
    const result = conditionalGroup(["a", "b"]);
    expect(result.break).toBe(false);
    expect(result.id).toBeUndefined();
  });

  it("passes shouldBreak option through to break", () => {
    const result = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(result.break).toBe(true);
  });

  it("passes id option through", () => {
    const id = Symbol("group-id");
    const result = conditionalGroup(["a", "b"], { id });
    expect(result.id).toBe(id);
  });

  it("does not let options override expandedStates", () => {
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
    const result = conditionalGroup(["only"]);
    expect(result.contents).toBe("only");
    expect(result.expandedStates).toEqual(["only"]);
  });
});
