import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal mock of AstPath supporting `node`, `call` and `each`.
 */
function createMockPath(node) {
  const path = {
    node,
    callCalls: [],
    eachCalls: [],
    call: jest.fn((callback, ...names) => {
      path.callCalls.push(names);
      return callback(path);
    }),
    each: jest.fn((callback, ...names) => {
      path.eachCalls.push(names);
      const list = names.reduce((value, name) => value[name], node);
      for (let i = 0; i < list.length; i++) {
        callback(path, i, list);
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over source for ImportExpression without options", () => {
    const node = { type: "ImportExpression", source: { type: "Literal" } };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.callCalls).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates over source and options for ImportExpression with options", () => {
    const node = {
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callCalls).toEqual([["source"], ["options"]]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType with options", () => {
    const node = {
      type: "TSImportType",
      source: {},
      options: {},
    };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callCalls).toEqual([["source"], ["options"]]);
    expect(iteratee.mock.calls.map((c) => c[1])).toEqual([0, 1]);
  });

  it("handles TSImportType without options", () => {
    const node = { type: "TSImportType", source: {} };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callCalls).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over expression for TSExternalModuleReference", () => {
    const node = { type: "TSExternalModuleReference", expression: {} };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callCalls).toEqual([["expression"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("uses path.each over arguments for CallExpression", () => {
    const node = {
      type: "CallExpression",
      arguments: [{ type: "A" }, { type: "B" }, { type: "C" }],
    };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee.mock.calls.map((c) => c[1])).toEqual([0, 1, 2]);
  });

  it("does not call the iteratee for a call with no arguments", () => {
    const node = { type: "NewExpression", arguments: [] };
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("returns undefined", () => {
    const node = { type: "CallExpression", arguments: [] };
    const path = createMockPath(node);

    expect(iterateCallArgumentsPath(path, jest.fn())).toBeUndefined();
  });
});
