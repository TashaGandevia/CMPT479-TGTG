import { describe, it, expect } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter property on the object", () => {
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
    expect(Object.getOwnPropertyDescriptor(obj, "foo").enumerable).toBe(false);
    expect("foo" in obj).toBe(true);
  });

  it("uses the getter descriptor with no value", () => {
    const obj = {};
    const getter = () => "x";
    defineShortcut(obj, "foo", getter);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.get).toBe(getter);
    expect(desc.set).toBeUndefined();
    expect("value" in desc).toBe(false);
  });

  it("is not configurable or writable by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.configurable).toBe(false);
    expect(() => {
      Object.defineProperty(obj, "foo", { get: () => 2 });
    }).toThrow(TypeError);
  });

  it("calls the getter lazily on each access with `this` as the object", () => {
    const obj = { value: 10 };
    let calls = 0;
    defineShortcut(obj, "double", function () {
      calls++;
      return this.value * 2;
    });
    expect(calls).toBe(0);
    expect(obj.double).toBe(20);
    expect(calls).toBe(1);
    obj.value = 15;
    expect(obj.double).toBe(30);
    expect(calls).toBe(2);
  });

  it("ignores assignment to the property (no setter)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      obj.foo = 5;
    }).toThrow(TypeError); // ES modules are strict mode
    expect(obj.foo).toBe(1);
  });

  it("throws when redefining an existing non-configurable property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("works with symbol keys", () => {
    const obj = {};
    const sym = Symbol("s");
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
    expect(Object.keys(obj)).toEqual([]);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when the getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 5)).toThrow(TypeError);
  });

  it("throws on a frozen object", () => {
    const obj = Object.freeze({});
    expect(() => defineShortcut(obj, "foo", () => 1)).toThrow(TypeError);
  });
});
