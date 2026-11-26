import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createMockPath(node) {
  const path = {
    node,
    callNames: [],
    call: jest.fn((callback, ...names) => {
      path.callNames.push(names);
      return callback(path);
    }),
    each: jest.fn((callback, ...names) => {
      const list = node[names[0]] || [];
      for (let i = 0; i < list.length; i++) {
        callback(path, i, list);
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("visits the source of an ImportExpression", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "StringLiteral" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("visits source then options of an ImportExpression with options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "StringLiteral" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["source"], ["options"]]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("does not visit options when they are null", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: {},
      options: null,
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: {},
      options: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["source"], ["options"]]);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType without options", () => {
    const path = createMockPath({ type: "TSImportType", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("visits the expression of a TSExternalModuleReference", () => {
    const path = createMockPath({
      type: "TSExternalModuleReference",
      expression: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["expression"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates over arguments for a CallExpression", () => {
    const path = createMockPath({
      type: "CallExpression",
      arguments: [{ type: "A" }, { type: "B" }, { type: "C" }],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee.mock.calls.map((c) => c[1])).toEqual([0, 1, 2]);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const path = createMockPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).not.toHaveBeenCalled();
  });
});
