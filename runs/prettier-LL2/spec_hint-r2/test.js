import { shouldAddContentEnd } from "../src/language-js/location/index.js";
import * as prettier from "../src/index.js";

async function parseBody(text, parser = "babel") {
  const { ast } = await prettier.__debug.parse(text, { parser });
  const program = ast.type === "File" ? ast.program : ast;
  return program.body;
}

describe("setContentEnd (via postprocess)", () => {
  const cases = [
    { name: "expression statement", text: "foo();", marker: "foo()" },
    {
      name: "trailing whitespace before semicolon",
      text: "foo()   ;",
      marker: "foo()",
    },
    {
      name: "block comment before semicolon",
      text: "foo() /* c */ ;",
      marker: "foo()",
    },
    {
      name: "variable declaration",
      text: "var a = 1 ;",
      marker: "var a = 1",
    },
    {
      name: "variable declaration with comment",
      text: "const a = 1 /* x */ ;",
      marker: "const a = 1",
    },
    {
      name: "import declaration",
      text: 'import a from "a" ;',
      marker: 'import a from "a"',
    },
    {
      name: "export named declaration",
      text: "export { a } ;",
      marker: "export { a }",
    },
  ];

  for (const { name, text, marker } of cases) {
    it(`sets __contentEnd correctly for ${name}`, async () => {
      const body = await parseBody(text);
      const node = body[0];
      if (shouldAddContentEnd(node)) {
        expect(node.__contentEnd).toBe(text.indexOf(marker) + marker.length);
      } else {
        expect(node.__contentEnd).toBeUndefined();
      }
    });
  }

  it("does not set __contentEnd when the node does not end with a semicolon", async () => {
    const body = await parseBody("foo()\n");
    expect(body[0].__contentEnd).toBeUndefined();
  });

  it("does not set __contentEnd for a declaration without a semicolon", async () => {
    const body = await parseBody("var a = 1\n");
    expect(body[0].__contentEnd).toBeUndefined();
  });

  it("handles multiple statements independently", async () => {
    const text = "foo() ;\nbar()\nbaz()  ;";
    const body = await parseBody(text);
    expect(body).toHaveLength(3);

    if (shouldAddContentEnd(body[0])) {
      expect(body[0].__contentEnd).toBe(text.indexOf("foo()") + 5);
    } else {
      expect(body[0].__contentEnd).toBeUndefined();
    }
    expect(body[1].__contentEnd).toBeUndefined();
    if (shouldAddContentEnd(body[2])) {
      expect(body[2].__contentEnd).toBe(text.indexOf("baz()") + 5);
    } else {
      expect(body[2].__contentEnd).toBeUndefined();
    }
  });

  it("ignores a semicolon inside a comment when computing content end", async () => {
    const text = "foo() // trailing ;\n;";
    const body = await parseBody(text);
    const node = body[0];
    if (shouldAddContentEnd(node)) {
      expect(node.__contentEnd).toBe(text.indexOf("foo()") + 5);
    } else {
      expect(node.__contentEnd).toBeUndefined();
    }
  });

  it("works with the typescript parser", async () => {
    const text = "const a: number = 1 ;";
    const body = await parseBody(text, "typescript");
    const node = body[0];
    const marker = "const a: number = 1";
    if (shouldAddContentEnd(node)) {
      expect(node.__contentEnd).toBe(text.indexOf(marker) + marker.length);
    } else {
      expect(node.__contentEnd).toBeUndefined();
    }
  });
});
