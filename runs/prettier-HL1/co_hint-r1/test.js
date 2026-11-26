import { jest } from "@jest/globals";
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
    expect("foo" in obj).toBe(true);
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.enumerable).toBe(false);
    expect(typeof descriptor.get).toBe("function");
    expect(descriptor.set).toBeUndefined();
  });

  it("is non-configurable by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.configurable).toBe(false);
    expect(() => {
      Object.defineProperty(obj, "foo", { get: () => 2 });
    }).toThrow(TypeError);
  });

  it("calls the getter lazily, on each access", () => {
    const getter = jest.fn(() => "value");
    const obj = {};
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.foo).toBe("value");
    expect(obj.foo).toBe("value");
    expect(getter).toHaveBeenCalledTimes(2);
  });

  it("calls the getter with `this` bound to the object", () => {
    const obj = { name: "node" };
    defineShortcut(obj, "upper", function () {
      return this.name.toUpperCase();
    });
    expect(obj.upper).toBe("NODE");
    obj.name = "other";
    expect(obj.upper).toBe("OTHER");
  });

  it("does not allow assignment to the property (no setter)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    obj.foo = 2; // silently ignored in sloppy mode
    expect(obj.foo).toBe(1);
  });

  it("throws in strict mode when assigning", () => {
    "use strict";
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      "use strict";
      obj.foo = 2;
    }).toThrow(TypeError);
  });

  it("throws when redefining an existing non-configurable property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("can define multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a + obj.b).toBe(3);
    expect(Object.keys(obj)).toEqual([]);
  });

  it("works with symbol keys", () => {
    const sym = Symbol("key");
    const obj = {};
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when the getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 5)).toThrow(TypeError);
  });

  it("defines an undefined-returning getter when getter is undefined", () => {
    const obj = {};
    defineShortcut(obj, "foo", undefined);
    expect(obj.foo).toBeUndefined();
  });

  it("does not affect other objects sharing the prototype", () => {
    const a = {};
    const b = {};
    defineShortcut(a, "foo", () => 1);
    expect(b.foo).toBeUndefined();
  });
});
