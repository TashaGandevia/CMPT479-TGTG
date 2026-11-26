import { describe, it, expect } from "@jest/globals";
import { conditionalGroup } from "../src/document/builders/group.js";

describe("conditionalGroup", () => {
  it("returns a group doc whose contents is the first state", () => {
    const states = ["a", "b", "c"];
    const doc = conditionalGroup(states);

    expect(doc.type).toBe("group");
    expect(doc.contents).toBe("a");
    expect(doc.break).toBe(false);
    expect(doc.id).toBeUndefined();
  });

  it("stores all states in expandedStates", () => {
    const states = ["a", "b", "c"];
    const doc = conditionalGroup(states);

    expect(doc.expandedStates).toBe(states);
    expect(doc.expandedStates).toEqual(["a", "b", "c"]);
  });

  it("works with a single state", () => {
    const doc = conditionalGroup(["only"]);

    expect(doc.contents).toBe("only");
    expect(doc.expandedStates).toEqual(["only"]);
  });

  it("supports array docs as states", () => {
    const first = ["x", "y"];
    const second = ["z"];
    const doc = conditionalGroup([first, second]);

    expect(doc.contents).toBe(first);
    expect(doc.expandedStates).toEqual([first, second]);
  });

  it("passes shouldBreak option through to break", () => {
    const doc = conditionalGroup(["a", "b"], { shouldBreak: true });

    expect(doc.break).toBe(true);
    expect(doc.contents).toBe("a");
    expect(doc.expandedStates).toEqual(["a", "b"]);
  });

  it("passes id option through", () => {
    const id = Symbol("group-id");
    const doc = conditionalGroup(["a", "b"], { id });

    expect(doc.id).toBe(id);
  });

  it("expandedStates from states takes precedence over options.expandedStates", () => {
    const states = ["a", "b"];
    const doc = conditionalGroup(states, { expandedStates: ["other"] });

    expect(doc.expandedStates).toBe(states);
    expect(doc.contents).toBe("a");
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
