import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createMockPath(node) {
  const path = {
    node,
    currentName: undefined,
    call: jest.fn((callback, ...names) => {
      const previous = path.currentName;
      path.currentName = names[0];
      try {
        return callback(path);
      } finally {
        path.currentName = previous;
      }
    }),
    each: jest.fn((callback, ...names) => {
      const list = node[names[0]];
      list.forEach((value, index) => {
        const previous = path.currentName;
        path.currentName = index;
        try {
          callback(path, index, list);
        } finally {
          path.currentName = previous;
        }
      });
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("visits the source of an ImportExpression without options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.currentName, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(seen).toEqual([["source", 0]]);
    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call.mock.calls[0].slice(1)).toEqual(["source"]);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("visits source then options of an ImportExpression with options", () => {
    const path = createMockPath({
      type: "ImportExpression",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.currentName, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([
      ["source", 0],
      ["options", 1],
    ]);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("does not visit options when they are null or undefined", () => {
    for (const options of [null, undefined]) {
      const path = createMockPath({
        type: "ImportExpression",
        source: {},
        options,
      });
      const iteratee = jest.fn();

      iterateCallArgumentsPath(path, iteratee);

      expect(iteratee).toHaveBeenCalledTimes(1);
      expect(iteratee).toHaveBeenCalledWith(path, 0);
    }
  });

  it("handles TSImportType like ImportExpression", () => {
    const path = createMockPath({
      type: "TSImportType",
      source: { type: "Literal" },
      options: { type: "ObjectExpression" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.currentName, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(seen).toEqual([
      ["source", 0],
      ["options", 1],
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

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });

  it("visits the expression of a TSExternalModuleReference", () => {
    const path = createMockPath({
      type: "TSExternalModuleReference",
      expression: { type: "Literal" },
    });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.currentName, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee).toHaveBeenCalledWith(path, 0);
    expect(seen).toEqual([["expression", 0]]);
    expect(path.call.mock.calls[0].slice(1)).toEqual(["expression"]);
    expect(path.each).not.toHaveBeenCalled();
  });

  it("iterates over `arguments` for a CallExpression", () => {
    const path = createMockPath({
      type: "CallExpression",
      arguments: [{ type: "Identifier" }, { type: "Literal" }, {}],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each.mock.calls[0][0]).toBe(iteratee);
    expect(path.each.mock.calls[0].slice(1)).toEqual(["arguments"]);
    expect(path.call).not.toHaveBeenCalled();
    expect(iteratee).toHaveBeenCalledTimes(3);
    expect(iteratee.mock.calls.map((c) => c[1])).toEqual([0, 1, 2]);
  });

  it("iterates `arguments` for other node types such as NewExpression", () => {
    const path = createMockPath({
      type: "NewExpression",
      arguments: [{ type: "Identifier" }],
    });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each.mock.calls[0].slice(1)).toEqual(["arguments"]);
    expect(iteratee).toHaveBeenCalledTimes(1);
  });

  it("does not call the iteratee for a call with no arguments", () => {
    const path = createMockPath({ type: "CallExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(iteratee).not.toHaveBeenCalled();
  });
});
