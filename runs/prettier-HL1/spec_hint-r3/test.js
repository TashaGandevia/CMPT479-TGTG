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
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    expect(Object.getOwnPropertyDescriptor(obj, "foo").enumerable).toBe(false);
    expect("foo" in obj).toBe(true);
  });

  it("defines an accessor descriptor with a getter and no setter", () => {
    const obj = {};
    const getter = () => "x";
    defineShortcut(obj, "foo", getter);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.get).toBe(getter);
    expect(descriptor.set).toBeUndefined();
    expect(descriptor.configurable).toBe(false);
    expect("value" in descriptor).toBe(false);
  });

  it("calls the getter lazily, each time the property is accessed", () => {
    const obj = {};
    const getter = jest.fn(() => "v");
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    obj.foo;
    obj.foo;
    expect(getter).toHaveBeenCalledTimes(2);
  });

  it("invokes the getter with `this` bound to the object", () => {
    const obj = { value: 10 };
    defineShortcut(obj, "double", function () {
      return this.value * 2;
    });
    expect(obj.double).toBe(20);
    obj.value = 7;
    expect(obj.double).toBe(14);
  });

  it("ignores assignment to the property (no setter)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      obj.foo = 2;
    }).toThrow(TypeError); // ES modules are strict mode
    expect(obj.foo).toBe(1);
  });

  it("throws when redefining the same key (non-configurable)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
    expect(obj.foo).toBe(1);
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
    const obj = {};
    const key = Symbol("k");
    defineShortcut(obj, key, () => "sym");
    expect(obj[key]).toBe("sym");
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when the getter is not a function or undefined", () => {
    expect(() => defineShortcut({}, "foo", 123)).toThrow(TypeError);
  });

  it("accepts an undefined getter, yielding undefined on access", () => {
    const obj = {};
    defineShortcut(obj, "foo", undefined);
    expect(obj.foo).toBeUndefined();
    expect(Object.keys(obj)).toEqual([]);
  });

  it("throws when the target is frozen", () => {
    const obj = Object.freeze({});
    expect(() => defineShortcut(obj, "foo", () => 1)).toThrow(TypeError);
  });
});
