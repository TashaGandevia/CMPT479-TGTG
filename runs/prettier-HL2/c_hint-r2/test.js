import { jest } from "@jest/globals";
import { iterateCallArgumentsPath } from "../src/language-js/utilities/call-arguments.js";

function createPath(rootNode) {
  const stack = [rootNode];
  const path = {
    get node() {
      return stack.at(-1);
    },
    call: jest.fn((callback, ...names) => {
      const pushed = [];
      for (const name of names) {
        stack.push(stack.at(-1)[name]);
        pushed.push(name);
      }
      const result = callback(path);
      for (const _ of pushed) {
        stack.pop();
      }
      return result;
    }),
    each: jest.fn((callback, ...names) => {
      for (const name of names) {
        stack.push(stack.at(-1)[name]);
      }
      const array = stack.at(-1);
      for (let i = 0; i < array.length; i++) {
        stack.push(array[i]);
        callback(path, i, array);
        stack.pop();
      }
      for (const _ of names) {
        stack.pop();
      }
    }),
  };
  return path;
}

describe("iterateCallArgumentsPath", () => {
  it("iterates over `arguments` for a CallExpression", () => {
    const a = { type: "Identifier", name: "a" };
    const b = { type: "Identifier", name: "b" };
    const node = { type: "CallExpression", arguments: [a, b] };
    const path = createPath(node);
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.each).toHaveBeenCalledTimes(1);
    expect(path.each).toHaveBeenCalledWith(iteratee, "arguments");
    expect(path.call).not.toHaveBeenCalled();
    expect(seen).toEqual([
      [a, 0],
      [b, 1],
    ]);
  });

  it("does not call iteratee for a call with no arguments", () => {
    const path = createPath({ type: "NewExpression", arguments: [] });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).not.toHaveBeenCalled();
  });

  it("visits source only for ImportExpression without options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const path = createPath({ type: "ImportExpression", source });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call).toHaveBeenCalledWith(expect.any(Function), "source");
    expect(path.each).not.toHaveBeenCalled();
    expect(seen).toEqual([[source, 0]]);
  });

  it("visits source and options for ImportExpression with options", () => {
    const source = { type: "StringLiteral", value: "x" };
    const options = { type: "ObjectExpression", properties: [] };
    const path = createPath({ type: "ImportExpression", source, options });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(2);
    expect(path.call.mock.calls[0][1]).toBe("source");
    expect(path.call.mock.calls[1][1]).toBe("options");
    expect(seen).toEqual([
      [source, 0],
      [options, 1],
    ]);
  });

  it("handles TSImportType with source and options", () => {
    const source = { type: "TSLiteralType" };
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
    const source = { type: "TSLiteralType" };
    const path = createPath({ type: "TSImportType", source });
    const seen = [];

    iterateCallArgumentsPath(path, (p, index) => {
      seen.push([p.node, index]);
    });

    expect(seen).toEqual([[source, 0]]);
  });

  it("visits expression for TSExternalModuleReference", () => {
    const expression = { type: "StringLiteral", value: "mod" };
    const path = createPath({ type: "TSExternalModuleReference", expression });
    const seen = [];
    const iteratee = jest.fn((p, index) => {
      seen.push([p.node, index]);
    });

    iterateCallArgumentsPath(path, iteratee);

    expect(path.call).toHaveBeenCalledTimes(1);
    expect(path.call).toHaveBeenCalledWith(expect.any(Function), "expression");
    expect(path.each).not.toHaveBeenCalled();
    expect(seen).toEqual([[expression, 0]]);
  });

  it("passes the path itself to the iteratee in import cases", () => {
    const source = { type: "StringLiteral" };
    const path = createPath({ type: "ImportExpression", source });
    const iteratee = jest.fn();

    iterateCallArgumentsPath(path, iteratee);

    expect(iteratee).toHaveBeenCalledWith(path, 0);
  });
});
