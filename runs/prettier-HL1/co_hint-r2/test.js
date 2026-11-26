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

  it("property is non-configurable by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.configurable).toBe(false);
    expect(() => {
      Object.defineProperty(obj, "foo", { get: () => 2 });
    }).toThrow(TypeError);
  });

  it("calls the getter lazily on each access", () => {
    const getter = jest.fn(() => "value");
    const obj = {};
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.foo).toBe("value");
    expect(getter).toHaveBeenCalledTimes(1);
    expect(obj.foo).toBe("value");
    expect(getter).toHaveBeenCalledTimes(2);
  });

  it("invokes the getter with `this` bound to the object", () => {
    const obj = { x: 10 };
    defineShortcut(obj, "double", function () {
      return this.x * 2;
    });
    expect(obj.double).toBe(20);
    obj.x = 7;
    expect(obj.double).toBe(14);
  });

  it("does not allow assignment through a setter (no setter defined)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      "use strict";
      obj.foo = 5;
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("can define multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
  });

  it("throws when redefining an existing non-configurable property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when target is not an object", () => {
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 5)).toThrow(TypeError);
  });

  it("supports symbol keys", () => {
    const sym = Symbol("s");
    const obj = {};
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
    expect(Object.getOwnPropertySymbols(obj)).toEqual([sym]);
  });
});
