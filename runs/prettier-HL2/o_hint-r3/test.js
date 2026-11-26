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
    calls,
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("calls iteratee for source of ImportExpression without options", () => {
    const node = { type: "ImportExpression", source: { type: "Literal" } };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("calls iteratee for source and options of ImportExpression", () => {
    const node = {
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType with options", () => {
    const node = {
      type: "TSImportType",
      source: {},
      options: {},
    };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.calls.map((c) => c.names[0])).toEqual(["source", "options"]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType without options", () => {
    const node = { type: "TSImportType", source: {} };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("calls iteratee for expression of TSExternalModuleReference", () => {
    const node = { type: "TSExternalModuleReference", expression: {} };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates over arguments for a CallExpression", () => {
    const args = [{ type: "A" }, { type: "B" }, { type: "C" }];
    const node = { type: "CallExpression", arguments: args };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each.mock.calls[0][0]).toBe(iteratee);
    expect(path.each.mock.calls[0][1]).toBe("arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0, args);
    expect(iteratee).toHaveBeenNthCalledWith(3, path, 2, args);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const node = { type: "NewExpression", arguments: [] };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(iteratee).not.toHaveBeenCalled();
  });
});
