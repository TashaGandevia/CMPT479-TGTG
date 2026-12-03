import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createMockPath(node) {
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
      path.stack.push(...names);
      try {
        const list = names.reduce((value, name) => value[name], node);
        for (let index = 0; index < list.length; index++) {
          path.stack.push(index);
          try {
            callback(path, index, list);
          } finally {
            path.stack.pop();
          }
        }
      } finally {
        names.forEach(() => path.stack.pop());
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates the source of an ImportExpression without options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "StringLiteral" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(seen).toEqual([[0, ["source"]]]);
    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates source and options of an ImportExpression with options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "StringLiteral" },
      options: { type: "ObjectExpression" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      [0, ["source"]],
      [1, ["options"]],
    ]);
    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("does not iterate options when they are null", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: {},
      options: null,
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: {},
      options: {},
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(seen).toEqual([
      [0, ["source"]],
      [1, ["options"]],
    ]);
  });

  it("handles TSImportType without options", () => {
    const path = createMockPath({ type: "TSImportType", source: {} });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("iterates the expression of a TSExternalModuleReference", () => {
    const path = createMockPath({
      type: "TSExternalModuleReference",
      expression: {},
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([[0, ["expression"]]]);
    expect(path.call.mock.calls[0][1]).toBe("expression");
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates over arguments for a CallExpression", () => {
    const path = createMockPath({
      type: "CallExpression",
      arguments: [{ type: "A" }, { type: "B" }, { type: "C" }],
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([index, [...p.stack]]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(seen).toEqual([
      [0, ["arguments", 0]],
      [1, ["arguments", 1]],
      [2, ["arguments", 2]],
    ]);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const path = createMockPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("returns undefined", () => {
    const path = createMockPath({ type: "CallExpression", arguments: [] });
    expect(iterateCallArgumentsPath(path, () => 1)).toBeUndefined();

    const importPath = createMockPath({ type: "ImportExpression", source: {} });
    expect(iterateCallArgumentsPath(importPath, () => 1)).toBeUndefined();
  });
});
