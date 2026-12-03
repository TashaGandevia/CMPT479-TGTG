import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Creates a minimal fake AstPath that supports `node`, `call` and `each`.
 * `call(fn, ...names)` descends into the named properties, runs fn, and restores the stack.
 * `each(fn, name)` iterates over the array at the property name.
 */
function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack.at(-1);
    },
    call: jest.fn((callback, ...names) => {
      const saved = stack.length;
      for (const name of names) {
        stack.push(stack.at(-1)[name]);
      }
      try {
        return callback(path);
      } finally {
        stack.length = saved;
      }
    }),
    each: jest.fn((callback, ...names) => {
      const saved = stack.length;
      let value = stack.at(-1);
      for (const name of names) {
        value = value[name];
        stack.push(value);
      }
      const array = value;
      for (let i = 0; i < array.length; i++) {
        stack.push(array[i]);
        try {
          callback(path, i, array);
        } finally {
          stack.pop();
        }
      }
      stack.length = saved;
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over each argument for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const node = { type: "CallExpression", arguments: [a, b] };
    const path = createPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    const result = iterateCallArgumentsPath(path, iteratee);

    expect(result).toBeUndefined();
    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each.mock.calls[0][1]).toBe("arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
  });

  it("does not call iteratee when there are no arguments", () => {
    const node = { type: "NewExpression", arguments: [] };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).not.toHaveBeenCalled();
    expect(path.each).toHaveBeenCalledTimes(1);
  });

  it("handles ImportExpression with only a source", () => {
    const source = { type: "StringLiteral", value: "x" };
    const node = { type: "ImportExpression", source };
    const path = createPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.each).not.toHaveBeenCalled();
    expect(seen).toEqual([[source, 0]]);
  });

  it("handles ImportExpression with source and options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const node = { type: "ImportExpression", source, options };
    const path = createPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "TSLiteralType" };
    const options = { type: "ObjectExpression" };
    const node = { type: "TSImportType", source, options };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee.mock.calls[0][1]).toBe(0);
    expect(iteratee.mock.calls[1][1]).toBe(1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType without options", () => {
    const source = { type: "TSLiteralType" };
    const node = { type: "TSImportType", source };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee.mock.calls[0][1]).toBe(0);
  });

  it("handles TSExternalModuleReference using the expression", () => {
    const expression = { type: "StringLiteral", value: "mod" };
    const node = { type: "TSExternalModuleReference", expression };
    const path = createPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(path.each).not.toHaveBeenCalled();
    expect(seen).toEqual([[expression, 0]]);
  });

  it("restores the path to the original node after iterating", () => {
    const source = { type: "StringLiteral", value: "x" };
    const node = { type: "ImportExpression", source };
    const path = createPath(node);

    iterateCallArgumentsPath(path, () => {});

    expect(path.node).toBe(node);
  });
});
