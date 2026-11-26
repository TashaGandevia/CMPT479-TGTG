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
    expect(Object.prototype.propertyIsEnumerable.call(obj, "foo")).toBe(false);
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.enumerable).toBe(false);
    expect(typeof descriptor.get).toBe("function");
    expect(descriptor.set).toBeUndefined();
  });

  it("calls the getter with `this` bound to the object", () => {
    const obj = { value: 10 };
    defineShortcut(obj, "double", function () {
      return this.value * 2;
    });
    expect(obj.double).toBe(20);
    obj.value = 7;
    expect(obj.double).toBe(14);
  });

  it("evaluates the getter lazily on each access", () => {
    let count = 0;
    const obj = {};
    defineShortcut(obj, "counter", () => ++count);
    expect(count).toBe(0);
    expect(obj.counter).toBe(1);
    expect(obj.counter).toBe(2);
    expect(count).toBe(2);
  });

  it("is non-configurable so it cannot be redefined or deleted", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.configurable).toBe(false);
    expect(() => {
      defineShortcut(obj, "foo", () => 2);
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("does not allow assignment to the property (no setter)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      "use strict";
      obj.foo = 5;
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("supports symbol keys", () => {
    const sym = Symbol("shortcut");
    const obj = {};
    defineShortcut(obj, sym, () => "sym-value");
    expect(obj[sym]).toBe("sym-value");
  });

  it("returns undefined", () => {
    const obj = {};
    expect(defineShortcut(obj, "foo", () => 1)).toBeUndefined();
  });

  it("throws if the target is not an object", () => {
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws if the getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 123)).toThrow(TypeError);
  });

  it("allows an undefined getter, yielding undefined on access", () => {
    const obj = {};
    defineShortcut(obj, "foo", undefined);
    expect(obj.foo).toBeUndefined();
  });

  it("can define multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
    expect(Object.keys(obj)).toEqual([]);
  });
});
