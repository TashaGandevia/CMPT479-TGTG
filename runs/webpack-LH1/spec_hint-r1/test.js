const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js",
	output: { path: __dirname + "/__out__" },
	...extra
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("creates a MultiCompiler for an array of options", () => {
		const compiler = webpack([
			baseOptions({ name: "a" }),
			baseOptions({ name: "b" })
		]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		expect(compiler.compilers[0].name).toBe("a");
		expect(compiler.compilers[1].name).toBe("b");
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ entry: 123 })).toThrow();
	});

	it("passes validation errors to the callback and returns null", done => {
		const cb = jest.fn(err => {
			expect(err).toBeInstanceOf(Error);
			done();
		});
		const result = webpack({ entry: 123 }, cb);
		expect(result).toBeNull();
	});

	it("runs the compiler and calls the callback when watch is not set", done => {
		const stats = { fake: true };
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(null, stats);
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb();
		});
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const compiler = webpack(baseOptions(), (err, s) => {
			expect(err).toBeFalsy();
			expect(s).toBe(stats);
			expect(watchSpy).not.toHaveBeenCalled();
			done();
		});
		expect(compiler).toBeInstanceOf(Compiler);
	});

	it("starts watching with the given watchOptions when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(
			baseOptions({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
			cb
		);
		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({ aggregateTimeout: 123 }, cb);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("defaults watchOptions to an empty object when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const cb = jest.fn();
		webpack(baseOptions({ watch: true }), cb);
		expect(watchSpy).toHaveBeenCalledWith({}, cb);
	});

	it("watches a MultiCompiler if any config has watch set, with an array of watchOptions", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(
			[
				baseOptions({ name: "a" }),
				baseOptions({
					name: "b",
					watch: true,
					watchOptions: { poll: 100 }
				})
			],
			cb
		);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{}, { poll: 100 }], cb);
	});

	it("emits a deprecation when watch is set but no callback is given", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);
		const compiler = webpack(baseOptions({ watch: true }));
		expect(compiler).toBeInstanceOf(Compiler);
		const codes = deprecateSpy.mock.calls.map(c => c[2]);
		expect(codes).toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("does not emit the watch deprecation when watch is not set", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);
		webpack(baseOptions());
		const codes = deprecateSpy.mock.calls.map(c => c[2]);
		expect(codes).not.toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
		expect(codes).not.toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
	});
});
