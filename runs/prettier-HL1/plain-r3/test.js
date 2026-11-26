import { describe, it, expect } from "@jest/globals";
import { defineShortcut } from "../src/language-yaml/utilities.js";

describe("defineShortcut", () => {
  it("defines a getter that returns the getter's value", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 42);
    expect(obj.foo).toBe(42);
  });

  it("calls the getter with `this` bound to the object", () => {
    const obj = { value: "hello" };
    defineShortcut(obj, "upper", function () {
      return this.value.toUpperCase();
    });
    expect(obj.upper).toBe("HELLO");
  });

  it("evaluates the getter lazily on each access", () => {
    const obj = { count: 0 };
    defineShortcut(obj, "next", function () {
      this.count += 1;
      return this.count;
    });
    expect(obj.count).toBe(0);
    expect(obj.next).toBe(1);
    expect(obj.next).toBe(2);
  });

  it("defines a non-enumerable property", () => {
    const obj = { a: 1 };
    defineShortcut(obj, "shortcut", () => "x");
    expect(Object.keys(obj)).toEqual(["a"]);
    expect(JSON.stringify(obj)).toBe('{"a":1}');
    expect(Object.getOwnPropertyDescriptor(obj, "shortcut").enumerable).toBe(
      false,
    );
    expect("shortcut" in obj).toBe(true);
  });

  it("defines an accessor property with no setter", () => {
    const obj = {};
    const getter = () => 1;
    defineShortcut(obj, "foo", getter);
    const descriptor = Object.getOwnPropertyDescriptor(obj, "foo");
    expect(descriptor.get).toBe(getter);
    expect(descriptor.set).toBeUndefined();
    expect(descriptor.configurable).toBe(false);
  });

  it("does not allow reassigning the property (non-strict ignored or throws in strict)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => {
      obj.foo = 2;
    }).toThrow(TypeError);
    expect(obj.foo).toBe(1);
  });

  it("throws when redefining the same key since it is not configurable", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("works with symbol keys", () => {
    const obj = {};
    const sym = Symbol("s");
    defineShortcut(obj, sym, () => "sym");
    expect(obj[sym]).toBe("sym");
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(undefined, "foo", () => 1)).toThrow(TypeError);
  });

  it("throws when getter is not a function", () => {
    expect(() => defineShortcut({}, "foo", 5)).toThrow(TypeError);
  });

  it("returns undefined", () => {
    expect(defineShortcut({}, "foo", () => 1)).toBeUndefined();
  });

  it("works on class instances without affecting other instances", () => {
    class A {}
    const a = new A();
    const b = new A();
    defineShortcut(a, "foo", () => "a-foo");
    expect(a.foo).toBe("a-foo");
    expect(b.foo).toBeUndefined();
  });
});
