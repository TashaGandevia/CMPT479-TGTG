import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createMockPath(node) {
  const path = {
    node,
    call: jest.fn((callback) => callback()),
    each: jest.fn(),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("calls iteratee for source with index 0 for ImportExpression without options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call).toHaveBeenCalledWith(expect.any(Function), "source");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("calls iteratee for source and options for ImportExpression with options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call).toHaveBeenNthCalledWith(1, expect.any(Function), "source");
    expect(path.call).toHaveBeenNthCalledWith(2, expect.any(Function), "options");
    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(iteratee).toHaveBeenNthCalledWith(1, path, 0);
    expect(iteratee).toHaveBeenNthCalledWith(2, path, 1);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls.map((c) => c[1])).toEqual(["source", "options"]);
    expect(iteratee.mock.calls).toEqual([
      [path, 0],
      [path, 1],
    ]);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("handles TSImportType without options", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("does not call options when options is null", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: {},
      options: null,
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledTimes(1);
  });

  it("calls iteratee for expression with index 0 for TSExternalModuleReference", () => {
    const path = createMockPath({
      type: "TSExternalModuleReference",
      expression: { type: "Literal" },
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call).toHaveBeenCalledWith(expect.any(Function), "expression");
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("uses path.each over arguments for a CallExpression", () => {
    const path = createMockPath({
      type: "CallExpression",
      arguments: [{ type: "Identifier" }],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("uses path.each over arguments for NewExpression", () => {
    const path = createMockPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
  });

  it("returns undefined", () => {
    const path = createMockPath({ type: "CallExpression", arguments: [] });
    expect(iterateCallArgumentsPath(path, jest.fn())).toBeUndefined();
  });
});
