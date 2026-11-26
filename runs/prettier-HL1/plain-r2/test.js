import { describe, it, expect } from "@jest/globals";
import { jest } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter that returns the getter's value", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 42);
    expect(obj.foo).toBe(42);
  });

  it("defines a non-enumerable property", () => {
    const obj = { a: 1 };
    defineShortcut(obj, "foo", () => 42);
    expect(Object.keys(obj)).toEqual(["a"]);
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    expect(Object.getOwnPropertyDescriptor(obj, "foo").enumerable).toBe(false);
  });

  it("is still an own property", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(Object.prototype.hasOwnProperty.call(obj, "foo")).toBe(true);
    expect("foo" in obj).toBe(true);
  });

  it("calls the getter lazily and on each access", () => {
    const getter = jest.fn(() => "value");
    const obj = {};
    defineShortcut(obj, "foo", getter);
    expect(getter).not.toHaveBeenCalled();
    obj.foo;
    obj.foo;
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

  it("defines no setter and the property is not writable by assignment", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.set).toBeUndefined();
    expect(typeof desc.get).toBe("function");
    expect(() => {
      obj.foo = 5;
    }).toThrow(TypeError); // ES modules are strict mode
    expect(obj.foo).toBe(1);
  });

  it("creates a non-configurable property by default", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.configurable).toBe(false);
    expect(() => delete obj.foo).toThrow(TypeError);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("supports multiple shortcuts on the same object", () => {
    const obj = {};
    defineShortcut(obj, "a", () => 1);
    defineShortcut(obj, "b", () => 2);
    expect(obj.a).toBe(1);
    expect(obj.b).toBe(2);
  });

  it("supports symbol keys", () => {
    const sym = Symbol("s");
    const obj = {};
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when the getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 123)).toThrow(TypeError);
  });

  it("returns nothing", () => {
    expect(defineShortcut({}, "foo", () => 1)).toBeUndefined();
  });
});
