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

  it("is not configurable or writable by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.configurable).toBe(false);
    expect(() => {
      Object.defineProperty(obj, "foo", { get: () => 2 });
    }).toThrow(TypeError);
  });

  it("calls the getter lazily and on each access", () => {
    const getter = jest.fn(() => "value");
    const obj = {};
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.foo).toBe("value");
    expect(obj.foo).toBe("value");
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

  it("can define multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
    expect(Object.keys(obj)).toEqual([]);
  });

  it("throws when redefining an existing non-configurable property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("works with symbol keys", () => {
    const sym = Symbol("shortcut");
    const obj = {};
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
  });

  it("throws when target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
  });

  it("works on arrays and does not affect their length or iteration", () => {
    const arr = [1, 2, 3];
    defineShortcut(arr, "first", function () {
      return this[0];
    });
    expect(arr.first).toBe(1);
    expect(arr.length).toBe(3);
    expect(Object.keys(arr)).toEqual(["0", "1", "2"]);
  });

  it("does not copy the property onto spread clones", () => {
    const obj = { a: 1 };
    defineShortcut(obj, "foo", () => 1);
    const copy = { ...obj };
    expect(copy.foo).toBeUndefined();
    expect(copy).toEqual({ a: 1 });
  });
});
