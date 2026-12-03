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

  it("sets the property descriptor with get and no set", () => {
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
    let count = 0;
    const getter = jest.fn(() => ++count);
    defineShortcut(obj, "counter", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.counter).toBe(1);
    expect(obj.counter).toBe(2);
    expect(getter).toHaveBeenCalledTimes(2);
  });

  it("calls the getter with `this` bound to the object", () => {
    const obj = { value: 10 };
    defineShortcut(obj, "double", function () {
      return this.value * 2;
    });
    expect(obj.double).toBe(20);
    obj.value = 21;
    expect(obj.double).toBe(42);
  });

  it("ignores assignments silently or throws in strict mode, value unchanged", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => "original");
    try {
      obj.foo = "changed";
    } catch {
      // strict mode: setting a getter-only property throws
    }
    expect(obj.foo).toBe("original");
  });

  it("throws when redefining the same key (non-configurable)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("supports symbol keys", () => {
    const obj = {};
    const key = Symbol("k");
    defineShortcut(obj, key, () => "sym");
    expect(obj[key]).toBe("sym");
  });
});
```

Wait — `jest` must be imported from `@jest/globals`; here is the corrected complete file:

```js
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
    expect(Object.prototype.propertyIsEnumerable.call(obj, "foo")).toBe(false);
    expect("foo" in obj).toBe(true);
  });

  it("sets the property descriptor with get and no set", () => {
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
    let count = 0;
    const getter = jest.fn(() => ++count);
    defineShortcut(obj, "counter", getter);
    expect(getter).not.toHaveBeenCalled();
    expect(obj.counter).toBe(1);
    expect(obj.counter).toBe(2);
    expect(getter).toHaveBeenCalledTimes(2);
  });

  it("calls the getter with `this` bound to the object", () => {
    const obj = { value: 10 };
    defineShortcut(obj, "double", function () {
      return this.value * 2;
    });
    expect(obj.double).toBe(20);
    obj.value = 21;
    expect(obj.double).toBe(42);
  });

  it("keeps the value unchanged after an attempted assignment", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => "original");
    try {
      obj.foo = "changed";
    } catch {
      // strict mode: setting a getter-only property throws
    }
    expect(obj.foo).toBe("original");
  });

  it("throws when redefining the same key (non-configurable)", () => {
    const obj = {};
    defineShortcut(obj, "foo", () => 1);
    expect(() => defineShortcut(obj, "foo", () => 2)).toThrow(TypeError);
  });

  it("throws when the target is not an object", () => {
    expect(() => defineShortcut(null, "foo", () => 1)).toThrow(TypeError);
    expect(() => defineShortcut(1, "foo", () => 1)).toThrow(TypeError);
  });

  it("supports symbol keys", () => {
    const obj = {};
    const key = Symbol("k");
    defineShortcut(obj, key, () => "sym");
    expect(obj[key]).toBe("sym");
  });
});
