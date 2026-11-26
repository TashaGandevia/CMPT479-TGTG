import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createMockPath(node) {
  const path = {
    node,
    call: jest.fn((callback, ...names) => callback(path)),
    each: jest.fn((callback, ...names) => {
      const list = names.reduce((value, name) => value[name], node);
      for (let i = 0; i < list.length; i++) {
        callback(path, i, list);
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
    const path = createMockPath(node);
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee.mock.calls[0][1]).toBe(0);
    expect(iteratee.mock.calls[1][1]).toBe(1);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const path = createMockPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("handles ImportExpression with only a source", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("handles ImportExpression with source and options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType with source and options", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call.mock.calls.map((call) => call[1])).toEqual([
      "source",
      "options",
    ]);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType without options", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: { type: "Literal" },
      options: null,
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("handles TSExternalModuleReference via `expression`", () => {
    const path = createMockPath({
      type: "TSExternalModuleReference",
      expression: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("returns undefined", () => {
    const path = createMockPath({ type: "CallExpression", arguments: [] });
    expect(iterateCallArgumentsPath(path, jest.fn())).toBeUndefined();
  });
});
