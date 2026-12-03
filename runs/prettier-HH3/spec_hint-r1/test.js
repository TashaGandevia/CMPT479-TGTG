import { conditionalGroup } from "../src/document/builders/group.js";

describe("conditionalGroup", () => {
  it("returns a group doc whose contents is the first state", () => {
    const states = ["a", "b", "c"];
    const result = conditionalGroup(states);
    expect(result.type).toBe("group");
    expect(result.contents).toBe("a");
  });

  it("sets expandedStates to the states array", () => {
    const states = ["a", "b", "c"];
    const result = conditionalGroup(states);
    expect(result.expandedStates).toBe(states);
    expect(result.expandedStates).toEqual(["a", "b", "c"]);
  });

  it("defaults break to false and id to undefined when no options are given", () => {
    const result = conditionalGroup(["x", "y"]);
    expect(result.break).toBe(false);
    expect(result.id).toBeUndefined();
  });

  it("passes shouldBreak through to break", () => {
    const result = conditionalGroup(["x", "y"], { shouldBreak: true });
    expect(result.break).toBe(true);
  });

  it("passes id through", () => {
    const id = Symbol("id");
    const result = conditionalGroup(["x", "y"], { id });
    expect(result.id).toBe(id);
  });

  it("overrides an expandedStates option with the states argument", () => {
    const states = ["a", "b"];
    const result = conditionalGroup(states, { expandedStates: ["z"] });
    expect(result.expandedStates).toBe(states);
    expect(result.contents).toBe("a");
  });

  it("supports array docs as states", () => {
    const states = [["a", "b"], ["c"]];
    const result = conditionalGroup(states);
    expect(result.contents).toBe(states[0]);
    expect(result.expandedStates).toBe(states);
  });

  it("supports object docs as states", () => {
    const states = [{ type: "line" }, { type: "break-parent" }];
    const result = conditionalGroup(states);
    expect(result.contents).toBe(states[0]);
    expect(result.expandedStates).toHaveLength(2);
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
    expect(result.expandedStates).toEqual(["only"]);
  });

  it("throws when the first state is not a valid doc", () => {
    expect(() => conditionalGroup([])).toThrow();
  });
});
