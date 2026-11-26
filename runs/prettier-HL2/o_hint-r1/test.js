import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal fake AstPath implementing `call` and `each`
 * the way prettier's AstPath does (stack-based).
 */
class FakePath {
  constructor(node) {
    this.stack = [node];
    this.callLog = [];
    this.eachLog = [];
  }

  get node() {
    return this.stack.at(-1);
  }

  call(callback, ...names) {
    const { stack } = this;
    const { length } = stack;
    let value = this.node;
    for (const name of names) {
      value = value[name];
      stack.push(name, value);
    }
    this.callLog.push(names);
    try {
      return callback(this);
    } finally {
      stack.length = length;
    }
  }

  each(callback, ...names) {
    const { stack } = this;
    const { length } = stack;
    let value = this.node;
    for (const name of names) {
      value = value[name];
      stack.push(name, value);
    }
    this.eachLog.push(names);
    try {
      for (let i = 0; i < value.length; ++i) {
        stack.push(i, value[i]);
        callback(this, i, value);
        stack.length -= 2;
      }
    } finally {
      stack.length = length;
    }
  }
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const path = new FakePath({
      type: "CallExpression",
      callee: { type: "Identifier", name: "f" },
      arguments: [a, b],
    });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
    expect(path.eachLog).toEqual([["arguments"]]);
    expect(path.callLog).toEqual([]);
  });

  it("does not call iteratee for empty arguments", () => {
    const path = new FakePath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("visits only source for ImportExpression without options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = new FakePath({ type: "ImportExpression", source });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[source, 0]]);
    expect(path.callLog).toEqual([["source"]]);
  });

  it("visits source and options for ImportExpression with options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const path = new FakePath({ type: "ImportExpression", source, options });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
    expect(path.callLog).toEqual([["source"], ["options"]]);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const path = new FakePath({ type: "TSImportType", source, options });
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
    const source = { type: "StringLiteral", value: "x" };
    const path = new FakePath({ type: "TSImportType", source });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee.mock.calls[0][1]).toBe(0);
  });

  it("visits `expression` for TSExternalModuleReference", () => {
    const expression = { type: "StringLiteral", value: "x" };
    const path = new FakePath({ type: "TSExternalModuleReference", expression });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[expression, 0]]);
    expect(path.callLog).toEqual([["expression"]]);
  });

  it("restores the path stack after iteration", () => {
    const node = {
      type: "ImportExpression",
      source: { type: "StringLiteral" },
      options: { type: "ObjectExpression" },
    };
    const path = new FakePath(node);
    iterateCallArgumentsPath(path, () => {});
    expect(path.node).toBe(node);
    expect(path.stack).toHaveLength(1);
  });

  it("returns undefined", () => {
    const path = new FakePath({ type: "CallExpression", arguments: [] });
    expect(iterateCallArgumentsPath(path, () => {})).toBeUndefined();
  });
});
