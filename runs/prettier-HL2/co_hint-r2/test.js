import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal mock of prettier's AstPath supporting `call` and `each`.
 */
class MockPath {
  constructor(node) {
    this.node = node;
    this.stack = [node];
    this.callNames = [];
    this.eachNames = [];
  }

  call(callback, ...names) {
    this.callNames.push(names);
    const saved = this.node;
    let value = this.node;
    for (const name of names) {
      value = value[name];
    }
    this.node = value;
    try {
      return callback(this);
    } finally {
      this.node = saved;
    }
  }

  each(callback, ...names) {
    this.eachNames.push(names);
    const saved = this.node;
    let value = this.node;
    for (const name of names) {
      value = value[name];
    }
    const length = value.length;
    for (let index = 0; index < length; index++) {
      this.node = value[index];
      callback(this, index, value);
    }
    this.node = saved;
  }
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const node = { type: "CallExpression", arguments: [a, b] };
    const path = new MockPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
    expect(path.eachNames).toEqual([["arguments"]]);
    expect(path.callNames).toEqual([]);
  });

  it("does not call iteratee for empty arguments", () => {
    const node = { type: "NewExpression", arguments: [] };
    const path = new MockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).not.toHaveBeenCalled();
  });

  it("handles ImportExpression with source only", () => {
    const source = { type: "Literal", value: "x" };
    const node = { type: "ImportExpression", source };
    const path = new MockPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([[source, 0]]);
    expect(path.callNames).toEqual([["source"]]);
    expect(path.eachNames).toEqual([]);
  });

  it("handles ImportExpression with source and options", () => {
    const source = { type: "Literal", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const node = { type: "ImportExpression", source, options };
    const path = new MockPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
    expect(path.callNames).toEqual([["source"], ["options"]]);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "Literal", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const node = { type: "TSImportType", source, options };
    const path = new MockPath(node);
    const seen = [];

    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });

    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
  });

  it("handles TSImportType without options", () => {
    const source = { type: "Literal", value: "x" };
    const node = { type: "TSImportType", source };
    const path = new MockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee.mock.calls[0][1]).toBe(0);
    expect(path.callNames).toEqual([["source"]]);
  });

  it("handles TSExternalModuleReference via `expression`", () => {
    const expression = { type: "Literal", value: "mod" };
    const node = { type: "TSExternalModuleReference", expression };
    const path = new MockPath(node);
    const seen = [];

    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });

    expect(seen).toEqual([[expression, 0]]);
    expect(path.callNames).toEqual([["expression"]]);
    expect(path.eachNames).toEqual([]);
  });

  it("restores the path node after iterating", () => {
    const node = {
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    };
    const path = new MockPath(node);

    iterateCallArgumentsPath(path, () => {});

    expect(path.node).toBe(node);
  });
});
