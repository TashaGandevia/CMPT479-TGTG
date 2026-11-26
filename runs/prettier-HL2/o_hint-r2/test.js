import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal AstPath-like mock supporting `call` and `each`.
 */
function createPath(node) {
  const calls = [];
  const path = {
    node,
    call: jest.fn((callback, ...names) => {
      calls.push({ type: "call", names });
      return callback(path);
    }),
    each: jest.fn((callback, ...names) => {
      calls.push({ type: "each", names });
      const list = names.reduce((value, name) => value[name], node);
      for (let i = 0; i < list.length; i++) {
        callback(path, i, list);
      }
    }),
  };
  return { path, calls };
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const node = {
      type: "CallExpression",
      arguments: [{ type: "Identifier" }, { type: "Literal" }],
    };
    const { path } = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee.mock.calls[0][1]).toBe(0);
    expect(iteratee.mock.calls[1][1]).toBe(1);
  });

  it("does nothing for a call with no arguments", () => {
    const { path } = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).not.toHaveBeenCalled();
  });

  it("visits `source` with index 0 for ImportExpression without options", () => {
    const { path } = createPath({
      type: "ImportExpression",
      source: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("visits `source` and `options` for ImportExpression with options", () => {
    const { path, calls } = createPath({
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(calls.map((c) => c.names[0])).toEqual(["source", "options"]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType like ImportExpression", () => {
    const { path, calls } = createPath({
      type: "TSImportType",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(calls.map((c) => c.names[0])).toEqual(["source", "options"]);
    expect(iteratee).toHaveBeenCalledTimes(2);
  });

  it("handles TSImportType without options", () => {
    const { path } = createPath({
      type: "TSImportType",
      source: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("visits `expression` with index 0 for TSExternalModuleReference", () => {
    const { path } = createPath({
      type: "TSExternalModuleReference",
      expression: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });
});
