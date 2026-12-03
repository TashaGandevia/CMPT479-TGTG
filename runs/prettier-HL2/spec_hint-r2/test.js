import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal AstPath mock supporting `node`, `call` and `each`.
 * `call(fn, ...names)` descends into node[names...] while running fn,
 * and `each(fn, ...names)` iterates over an array property.
 */
function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack[stack.length - 1];
    },
    call(callback, ...names) {
      let value = path.node;
      for (const name of names) {
        value = value[name];
      }
      stack.push(value);
      try {
        return callback(path);
      } finally {
        stack.pop();
      }
    },
    each(callback, ...names) {
      let value = path.node;
      for (const name of names) {
        value = value[name];
      }
      for (let i = 0; i < value.length; i++) {
        stack.push(value[i]);
        try {
          callback(path, i, value);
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
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    const result = iterateCallArgumentsPath(path, iteratee);

    expect(result).toBeUndefined();
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
  });

  it("does not call iteratee when there are no arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("calls path.each with 'arguments' for generic nodes", () => {
    const path = createPath({ type: "CallExpression", arguments: [] });
    const eachSpy = jest.spyOn(path, "each");
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(eachSpy).toHaveBeenCalledWith(iteratee, "arguments");
  });

  it("handles ImportExpression with source only", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "ImportExpression", source });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([[source, 0]]);
  });

  it("handles ImportExpression with options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const path = createPath({ type: "ImportExpression", source, options });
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
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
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
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "TSImportType", source });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).toHaveBeenCalledTimes(1);
  });

  it("handles TSExternalModuleReference via `expression`", () => {
    const expression = { type: "StringLiteral", value: "mod" };
    const path = createPath({ type: "TSExternalModuleReference", expression });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([[expression, 0]]);
  });

  it("uses path.call with the right property names", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression" };
    const path = createPath({ type: "ImportExpression", source, options });
    const callSpy = jest.spyOn(path, "call");
    iterateCallArgumentsPath(path, () => {});
    expect(callSpy).toHaveBeenCalledTimes(2);
    expect(callSpy.mock.calls[0][1]).toBe("source");
    expect(callSpy.mock.calls[1][1]).toBe("options");
  });

  it("restores the path node after iteration", () => {
    const root = {
      type: "CallExpression",
      arguments: [{ type: "Identifier", name: "a" }],
    };
    const path = createPath(root);
    iterateCallArgumentsPath(path, () => {});
    expect(path.node).toBe(root);
  });
});
