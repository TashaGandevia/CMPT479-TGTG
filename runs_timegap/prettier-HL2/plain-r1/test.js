import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createPath(node) {
  const path = {
    node,
    callNames: [],
    eachNames: [],
    call: jest.fn((callback, ...names) => {
      path.callNames.push(names);
      return callback(path);
    }),
    each: jest.fn((callback, ...names) => {
      path.eachNames.push(names);
      const array = node[names[0]];
      for (let i = 0; i < array.length; i++) {
        callback(path, i, array);
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const node = {
      type: "CallExpression",
      arguments: [{ type: "Identifier" }, { type: "Literal" }],
    };
    const path = createPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee.mock.calls[0][1]).toBe(0);
    expect(iteratee.mock.calls[1][1]).toBe(1);
  });

  it("does not call the iteratee for a call with no arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("handles ImportExpression with only a source", () => {
    const path = createPath({ type: "ImportExpression", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).not.toHaveBeenCalled();
    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.callNames).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("handles ImportExpression with options", () => {
    const path = createPath({
      type: "ImportExpression",
      source: {},
      options: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).not.toHaveBeenCalled();
    expect(path.callNames).toEqual([["source"], ["options"]]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType with only a source", () => {
    const path = createPath({ type: "TSImportType", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.callNames).toEqual([["source"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("handles TSImportType with options", () => {
    const path = createPath({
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

  it("handles TSExternalModuleReference via `expression`", () => {
    const path = createPath({
      type: "TSExternalModuleReference",
      expression: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).not.toHaveBeenCalled();
    expect(path.callNames).toEqual([["expression"]]);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });
});
