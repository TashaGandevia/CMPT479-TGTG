import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createFakePath(node) {
  const path = {
    node,
    stack: [],
    call: jest.fn((callback, ...names) => {
      path.stack.push(...names);
      try {
        return callback(path);
      } finally {
        names.forEach(() => path.stack.pop());
      }
    }),
    each: jest.fn((callback, ...names) => {
      const list = names.reduce((value, name) => value[name], node);
      for (const [index] of list.entries()) {
        callback(path, index, list);
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over source only for ImportExpression without options", () => {
    const path = createFakePath({ type: "ImportExpression", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over source and options for ImportExpression with options", () => {
    const path = createFakePath({
      type: "ImportExpression",
      source: {},
      options: {},
    });
    const calls = [];
    const iteratee = jest.fn((p, index) => {
      calls.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(path.each).not.toHaveBeenCalled();
    expect(calls).toEqual([
      [0, ["source"]],
      [1, ["options"]],
    ]);
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createFakePath({
      type: "TSImportType",
      source: {},
      options: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType without options", () => {
    const path = createFakePath({ type: "TSImportType", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over expression for TSExternalModuleReference", () => {
    const path = createFakePath({
      type: "TSExternalModuleReference",
      expression: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over arguments for a CallExpression", () => {
    const path = createFakePath({
      type: "CallExpression",
      arguments: [{}, {}, {}],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).not.toHaveBeenCalled();
    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee.mock.calls.map((c) => c[1])).toEqual([0, 1, 2]);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const path = createFakePath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).not.toHaveBeenCalled();
  });
});
