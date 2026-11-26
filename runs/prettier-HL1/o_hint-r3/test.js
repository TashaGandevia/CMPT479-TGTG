import { describe, it, expect, jest } from "@jest/globals";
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
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    expect(Object.prototype.propertyIsEnumerable.call(obj, "foo")).toBe(false);
    expect("foo" in obj).toBe(true);
  });

  it("sets the property descriptor with get, enumerable false, non-configurable", () => {
    const obj = {};
    const getter = () => "x";
    defineShortcut(obj, "foo", getter);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.get).toBe(getter);
    expect(descriptor.set).toBeUndefined();
    expect(descriptor.enumerable).toBe(false);
    expect(descriptor.configurable).toBe(false);
  });

  it("calls the getter lazily, each time the property is accessed", () => {
    const obj = {};
    const getter = jest.fn(() => "value");
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.foo).toBe("value");
    expect(obj.foo).toBe("value");
    expect(getter).toHaveBeenCalledTimes(2);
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

  it("does not allow assignment to the property (no setter)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      "use strict";
      obj.foo = 2;
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("throws when redefining the same key since it is non-configurable", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("can define multiple independent shortcuts", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
    expect(Object.keys(obj)).toEqual([]);
  });

  it("throws on non-object targets", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
  });

  it("works with symbol keys", () => {
    const obj = {};
    const key = Symbol("k");
    defineShortcut(obj, key, () => "sym");
    expect(obj[key]).toBe("sym");
  });
});
