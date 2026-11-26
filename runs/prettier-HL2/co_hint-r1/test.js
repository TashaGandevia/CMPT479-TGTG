import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

/**
 * Minimal AstPath-like mock.
 * - call(callback, ...names): descends into node[name...] then runs callback, then restores.
 * - each(callback, ...names): descends into array and calls callback(path, index, value) for each.
 */
function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack.at(-1);
    },
    call(callback, ...names) {
      const saved = stack.length;
      let value = stack.at(-1);
      for (const name of names) {
        value = value[name];
        stack.push(value);
      }
      try {
        return callback(path);
      } finally {
        stack.length = saved;
      }
    },
    each(callback, ...names) {
      const saved = stack.length;
      let value = stack.at(-1);
      for (const name of names) {
        value = value[name];
        stack.push(value);
      }
      const array = value;
      for (let i = 0; i < array.length; i++) {
        stack.push(array[i]);
        callback(path, i, array);
        stack.pop();
      }
      stack.length = saved;
    },
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over arguments for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const path = createPath({ type: "CallExpression", arguments: [a, b] });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
  });

  it("does not call iteratee for empty arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).not.toHaveBeenCalled();
  });

  it("handles ImportExpression with source only", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "ImportExpression", source });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[source, 0]]);
  });

  it("handles ImportExpression with source and options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression" };
    const path = createPath({ type: "ImportExpression", source, options });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "StringLiteral", value: "y" };
    const options = { type: "ObjectExpression" };
    const path = createPath({ type: "TSImportType", source, options });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
  });

  it("handles TSImportType without options", () => {
    const source = { type: "StringLiteral", value: "y" };
    const path = createPath({ type: "TSImportType", source });
    const iteratee = jest.fn();
    iterateCallArgumentsPath(path, iteratee);
    expect(iteratee).toHaveBeenCalledTimes(1);
    expect(iteratee.mock.calls[0][1]).toBe(0);
  });

  it("handles TSExternalModuleReference via expression", () => {
    const expression = { type: "StringLiteral", value: "z" };
    const path = createPath({ type: "TSExternalModuleReference", expression });
    const seen = [];
    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });
    expect(seen).toEqual([[expression, 0]]);
  });

  it("restores the path node after iteration", () => {
    const root = {
      type: "ImportExpression",
      source: { type: "StringLiteral" },
      options: { type: "ObjectExpression" },
    };
    const path = createPath(root);
    iterateCallArgumentsPath(path, () => {});
    expect(path.node).toBe(root);
  });

  it("uses path.call and path.each appropriately", () => {
    const callPath = createPath({
      type: "ImportExpression",
      source: { type: "StringLiteral" },
    });
    const callSpy = jest.spyOn(callPath, "call");
    const eachSpy = jest.spyOn(callPath, "each");
    iterateCallArgumentsPath(callPath, () => {});
    expect(callSpy).toHaveBeenCalledWith(expect.any(Function), "source");
    expect(eachSpy).not.toHaveBeenCalled();

    const eachPath = createPath({ type: "CallExpression", arguments: [] });
    const eachSpy2 = jest.spyOn(eachPath, "each");
    const iteratee = () => {};
    iterateCallArgumentsPath(eachPath, iteratee);
    expect(eachSpy2).toHaveBeenCalledWith(iteratee, "arguments");
  });
});
