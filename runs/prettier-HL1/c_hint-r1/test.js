import { jest } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter that returns the computed value", () => {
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

  it("is present via Object.getOwnPropertyNames and `in`", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(Object.getOwnPropertyNames(obj)).toContain("foo");
    expect("foo" in obj).toBe(true);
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

  it("calls the getter with `this` bound to the object", () => {
    const obj = { x: 10 };
    defineShortcut(obj, "double", function () {
      return this.x * 2;
    });
    expect(obj.double).toBe(20);
    obj.x = 7;
    expect(obj.double).toBe(14);
  });

  it("creates an accessor descriptor with no setter, not configurable", () => {
    const getter = () => 1;
    const obj = {};
    defineShortcut(obj, "foo", getter);
    const desc = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(desc.get).toBe(getter);
    expect(desc.set).toBeUndefined();
    expect(desc.configurable).toBe(false);
  });

  it("ignores assignment (non-strict) or throws in strict mode, value unchanged", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    try {
      obj.foo = 5;
    } catch {
      // strict mode TypeError is acceptable
    }
    expect(obj.foo).toBe(1);
  });

  it("supports symbol keys", () => {
    const sym = Symbol("s");
    const obj = {};
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
    expect(Object.getOwnPropertySymbols(obj)).toContain(sym);
  });

  it("throws when redefining the same key (non-configurable) with a different getter", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when the target is frozen", () => {
    const obj = Object.freeze({});
    expect(() => defineShortcut(obj, "foo", () => 1)).toThrow(TypeError);
  });

  it("returns undefined", () => {
    expect(defineShortcut({}, "foo", () => 1)).toBeUndefined();
  });

  it("propagates errors thrown by the getter on access", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => {
      throw new Error("boom");
    });
    expect(() => obj.foo).toThrow("boom");
  });
});
