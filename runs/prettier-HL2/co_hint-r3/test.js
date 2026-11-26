import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal AstPath-like mock supporting `call` and `each`.
 * It tracks the "current" node via a stack so we can verify that the
 * iteratee is invoked while the path is focused on the right child.
 */
function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack.at(-1);
    },
    callLog: [],
    eachLog: [],
    call(callback, ...names) {
      let value = stack.at(-1);
      for (const name of names) {
        value = value[name];
      }
      path.callLog.push(names);
      stack.push(value);
      try {
        return callback(path);
      } finally {
        stack.pop();
      }
    },
    each(callback, ...names) {
      let value = stack.at(-1);
      for (const name of names) {
        value = value[name];
      }
      path.eachLog.push(names);
      for (let index = 0; index < value.length; index++) {
        stack.push(value[index]);
        try {
          callback(path, index, value);
        } finally {
          stack.pop();
        }
      }
    },
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const path = createPath({ type: "CallExpression", arguments: [a, b] });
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

  it("does not call iteratee for a call with no arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("handles ImportExpression with only source", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "ImportExpression", source });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[source, 0]]);
    expect(path.callLog).toEqual([["source"]]);
    expect(path.eachLog).toEqual([]);
  });

  it("handles ImportExpression with source and options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const path = createPath({ type: "ImportExpression", source, options });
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

  it("skips falsy options for ImportExpression", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "ImportExpression", source, options: null });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee.mock.calls[0][1]).toBe(0);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "TSLiteralType" };
    const options = { type: "ObjectExpression" };
    const path = createPath({ type: "TSImportType", source, options });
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
    const source = { type: "TSLiteralType" };
    const path = createPath({ type: "TSImportType", source });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).toHaveBeenCalledTimes(1);
  });

  it("handles TSExternalModuleReference via `expression`", () => {
    const expression = { type: "StringLiteral", value: "mod" };
    const path = createPath({ type: "TSExternalModuleReference", expression });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[expression, 0]]);
    expect(path.callLog).toEqual([["expression"]]);
    expect(path.eachLog).toEqual([]);
  });

  it("passes the path itself to the iteratee for import-like nodes", () => {
    const source = { type: "StringLiteral" };
    const path = createPath({ type: "ImportExpression", source });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee.mock.calls[0][0]).toBe(path);
  });

  it("returns undefined", () => {
    const path = createPath({ type: "CallExpression", arguments: [] });
    expect(iterateCallArgumentsPath(path, () => 1)).toBeUndefined();
  });
});
