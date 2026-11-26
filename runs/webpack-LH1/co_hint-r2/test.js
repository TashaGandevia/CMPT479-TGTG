const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = () => ({
	mode: "none",
	context: __dirname,
	entry: "./does-not-matter.js"
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object without callback", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
		expect(compiler.options.mode).toBe("none");
		expect(compiler.options.context).toBe(__dirname);
	});

	it("creates a MultiCompiler for an array of options", () => {
		const compiler = webpack([baseOptions(), baseOptions()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		expect(compiler.compilers[0]).toBeInstanceOf(Compiler);
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ mode: "not-a-valid-mode" })).toThrow();
	});

	it("passes validation errors to the callback and returns null", done => {
		const callback = jest.fn(err => {
			expect(err).toBeInstanceOf(Error);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
		const result = webpack({ mode: "not-a-valid-mode" }, callback);
		expect(result).toBeNull();
		// callback must be async
		expect(callback).not.toHaveBeenCalled();
	});

	it("runs and closes the compiler when callback is given and watch is not set", () => {
		const stats = { fake: true };
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, stats);
			});
		const closeSpy = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb(null);
			});
		const watchSpy = jest.spyOn(Compiler.prototype, "watch");
		const callback = jest.fn();

		const compiler = webpack(baseOptions(), callback);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(closeSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, stats);
	});

	it("forwards run error to the callback", () => {
		const error = new Error("run failed");
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(error, undefined);
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb(null);
		});
		const callback = jest.fn();
		webpack(baseOptions(), callback);
		expect(callback).toHaveBeenCalledWith(error, undefined);
	});

	it("starts watching with watchOptions when watch is true and callback given", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest.spyOn(Compiler.prototype, "run");
		const callback = jest.fn();

		const compiler = webpack(
			{ ...baseOptions(), watch: true, watchOptions: { aggregateTimeout: 10 } },
			callback
		);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({ aggregateTimeout: 10 }, callback);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("uses empty watchOptions when none are provided", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const callback = jest.fn();
		webpack({ ...baseOptions(), watch: true }, callback);
		expect(watchSpy).toHaveBeenCalledWith({}, callback);
	});

	it("watches a MultiCompiler if any of the configs has watch set", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const callback = jest.fn();

		const compiler = webpack(
			[
				baseOptions(),
				{ ...baseOptions(), watch: true, watchOptions: { aggregateTimeout: 5 } }
			],
			callback
		);

		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{}, { aggregateTimeout: 5 }], callback);
	});

	it("runs a MultiCompiler when no config has watch set", () => {
		const stats = { multi: true };
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, stats);
			});
		jest
			.spyOn(MultiCompiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb(null);
			});
		const watchSpy = jest.spyOn(MultiCompiler.prototype, "watch");
		const callback = jest.fn();

		webpack([baseOptions(), baseOptions()], callback);

		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, stats);
	});

	it("emits a deprecation when watch is set but no callback is provided", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);
		const compiler = webpack({ ...baseOptions(), watch: true });
		expect(compiler).toBeInstanceOf(Compiler);
		const codes = deprecateSpy.mock.calls.map(call => call[2]);
		expect(codes).toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("does not emit the watch deprecation when watch is not set", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);
		webpack(baseOptions());
		const codes = deprecateSpy.mock.calls.map(call => call[2]);
		expect(codes).not.toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
		expect(codes).not.toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
	});
});
