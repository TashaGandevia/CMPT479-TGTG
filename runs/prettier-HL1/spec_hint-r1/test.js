import { describe, it, expect } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter property that returns the getter's value", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 42);
    expect(obj.foo).toBe(42);
  });

  it("returns undefined", () => {
    const obj = {};
    expect(defineShortcut(obj, "foo", () => 1)).toBeUndefined();
  });

  it("defines a non-enumerable property", () => {
    const obj = { a: 1 };
    defineShortcut(obj, "foo", () => 42);
    expect(Object.keys(obj)).toEqual(["a"]);
    expect(Object.prototype.propertyIsEnumerable.call(obj, "foo")).toBe(false);
    expect("foo" in obj).toBe(true);
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    const seen = [];
    for (const k in obj) {
      seen.push(k);
    }
    expect(seen).toEqual(["a"]);
  });

  it("sets a descriptor with get function and no setter", () => {
    const obj = {};
    const getter = () => "x";
    defineShortcut(obj, "foo", getter);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.get).toBe(getter);
    expect(desc.set).toBeUndefined();
    expect(desc.enumerable).toBe(false);
    expect(desc.configurable).toBe(false);
  });

  it("calls the getter lazily with `this` bound to the object", () => {
    const obj = { value: 10 };
    let calls = 0;
    let receivedThis;
    defineShortcut(obj, "double", function () {
      calls++;
      receivedThis = this;
      return this.value * 2;
    });
    expect(calls).toBe(0);
    expect(obj.double).toBe(20);
    expect(calls).toBe(1);
    expect(receivedThis).toBe(obj);
    obj.value = 7;
    expect(obj.double).toBe(14);
    expect(calls).toBe(2);
  });

  it("does not allow assignment to the shortcut property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      obj.foo = 2;
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("throws when redefining the same key", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
  });

  it("works with symbol keys", () => {
    const obj = {};
    const sym = Symbol("s");
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
  });

  it("throws if getter is not a function or undefined", () => {
    const obj = {};
    expect(() => defineShortcut(obj, "foo", 5)).toThrow(TypeError);
  });
});
