import { describe, it, expect } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter property that returns the getter's value", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 42);
    expect(obj.foo).toBe(42);
  });

  it("defines a non-enumerable property", () => {
    const obj = { a: 1 };
    defineShortcut(obj, "foo", () => "bar");
    expect(Object.keys(obj)).toEqual(["a"]);
    expect(Object.keys(obj)).not.toContain("foo");
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.enumerable).toBe(false);
    expect(typeof descriptor.get).toBe("function");
    expect(descriptor.set).toBeUndefined();
  });

  it("is not configurable or writable by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.configurable).toBe(false);
    expect(() => {
      Object.defineProperty(obj, "foo", { get: () => 2 });
    }).toThrow(TypeError);
  });

  it("calls the getter lazily with `this` bound to the object", () => {
    const calls = [];
    const obj = { value: 10 };
    defineShortcut(obj, "double", function () {
      calls.push(this);
      return this.value * 2;
    });
    expect(calls).toHaveLength(0);
    expect(obj.double).toBe(20);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toBe(obj);
  });

  it("re-evaluates the getter on every access", () => {
    const obj = { value: 1 };
    defineShortcut(obj, "current", function () {
      return this.value;
    });
    expect(obj.current).toBe(1);
    obj.value = 5;
    expect(obj.current).toBe(5);
  });

  it("ignores assignment silently in sloppy mode or throws in strict mode, without changing value", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => "original");
    try {
      obj.foo = "changed";
    } catch {
      // strict mode (ES modules) throws TypeError
    }
    expect(obj.foo).toBe("original");
  });

  it("throws TypeError when assigning in strict mode", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => "original");
    expect(() => {
      obj.foo = "changed";
    }).toThrow(TypeError);
  });

  it("can define multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
    expect(Object.keys(obj)).toEqual([]);
  });

  it("works with symbol keys", () => {
    const sym = Symbol("shortcut");
    const obj = {};
    defineShortcut(obj, sym, () => "sym-value");
    expect(obj[sym]).toBe("sym-value");
  });

  it("throws if the property already exists as non-configurable", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("can redefine over an existing configurable data property", () => {
    const obj = { foo: "plain" };
    defineShortcut(obj, "foo", () => "getter");
    expect(obj.foo).toBe("getter");
    expect(Object.keys(obj)).toEqual([]);
  });

  it("returns undefined", () => {
    expect(defineShortcut({}, "foo", () => 1)).toBeUndefined();
  });
});
