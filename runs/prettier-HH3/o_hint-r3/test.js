import { describe, it, expect } from "@jest/globals";
import { conditionalGroup } from "../src/document/builders/group.js";

describe("conditionalGroup", () => {
  it("returns a group doc whose contents is the first state", () => {
    const states = ["a", "b", "c"];
    const doc = conditionalGroup(states);
    expect(doc.type).toBe("group");
    expect(doc.contents).toBe("a");
  });

  it("stores the states array as expandedStates", () => {
    const states = ["a", "b", "c"];
    const doc = conditionalGroup(states);
    expect(doc.expandedStates).toBe(states);
    expect(doc.expandedStates).toEqual(["a", "b", "c"]);
  });

  it("defaults break to false and id to undefined", () => {
    const doc = conditionalGroup(["a", "b"]);
    expect(doc.break).toBe(false);
    expect(doc.id).toBeUndefined();
  });

  it("honors shouldBreak option", () => {
    const doc = conditionalGroup(["a", "b"], { shouldBreak: true });
    expect(doc.break).toBe(true);
    expect(doc.contents).toBe("a");
  });

  it("passes the id option through", () => {
    const id = Symbol("my-group");
    const doc = conditionalGroup(["a", "b"], { id });
    expect(doc.id).toBe(id);
  });

  it("works with array docs as states", () => {
    const first = ["x", "y"];
    const second = ["z"];
    const doc = conditionalGroup([first, second]);
    expect(doc.contents).toBe(first);
    expect(doc.expandedStates).toEqual([first, second]);
  });

  it("works with a single state", () => {
    const states = ["only"];
    const doc = conditionalGroup(states);
    expect(doc.contents).toBe("only");
    expect(doc.expandedStates).toBe(states);
  });

  it("overrides any expandedStates given in options", () => {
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

  it("returns a new object on each call", () => {
    const states = ["a", "b"];
    expect(conditionalGroup(states)).not.toBe(conditionalGroup(states));
  });
});
