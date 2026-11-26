import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createPath(node) {
  const path = {
    node,
    call: jest.fn((callback, ...names) => callback(path, ...names)),
    each: jest.fn((callback, ...names) => {
      let value = node;
      for (const name of names) {
        value = value[name];
      }
      for (const [index, element] of value.entries()) {
        callback(path, index, value);
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over source for ImportExpression without options", () => {
    const path = createPath({ type: "ImportExpression", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over source and options for ImportExpression with options", () => {
    const path = createPath({
      type: "ImportExpression",
      source: {},
      options: {},
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createPath({ type: "TSImportType", source: {}, options: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call.mock.calls.map((call) => call[1])).toEqual([
      "source",
      "options",
    ]);
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
  });

  it("handles TSImportType without options", () => {
    const path = createPath({ type: "TSImportType", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates over expression for TSExternalModuleReference", () => {
    const path = createPath({ type: "TSExternalModuleReference", expression: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(path.each).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("uses path.each over arguments for other nodes", () => {
    const path = createPath({
      type: "CallExpression",
      arguments: [{}, {}, {}],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).not.toHaveBeenCalled();
    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each.mock.calls[0][0]).toBe(iteratee);
    expect(path.each.mock.calls[0][1]).toBe("arguments");
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee.mock.calls.map((call) => call[1])).toEqual([0, 1, 2]);
  });

  it("does not call iteratee for call expression with no arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(iteratee).not.toHaveBeenCalled();
  });
});
