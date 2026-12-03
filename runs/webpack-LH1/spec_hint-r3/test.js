const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = () => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js"
});

describe("webpack (create)", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("creates a MultiCompiler for an array of options", () => {
		const compiler = webpack([baseOptions(), baseOptions()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		expect(compiler.compilers[0]).toBeInstanceOf(Compiler);
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ ...baseOptions(), mode: "invalid-mode" })).toThrow(
			/Invalid configuration object/
		);
	});

	it("throws a validation error for invalid options inside an array", () => {
		expect(() =>
			webpack([baseOptions(), { ...baseOptions(), mode: "invalid-mode" }])
		).toThrow(/Invalid configuration object/);
	});

	it("passes validation errors to the callback and returns null", done => {
		const callback = jest.fn(err => {
			expect(err).toBeInstanceOf(Error);
			expect(err.message).toMatch(/Invalid configuration object/);
			done();
		});
		const result = webpack({ ...baseOptions(), mode: "invalid-mode" }, callback);
		expect(result).toBeNull();
		// callback is asynchronous
		expect(callback).not.toHaveBeenCalled();
	});

	it("runs and closes the compiler when a callback is given and watch is not set", () => {
		const stats = { fake: "stats" };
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
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack(baseOptions(), callback);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(closeSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, stats);
	});

	it("forwards run errors to the callback", () => {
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

	it("forwards close errors to the callback", () => {
		const error = new Error("close failed");
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(null, "stats");
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb(error);
		});
		const callback = jest.fn();
		webpack(baseOptions(), callback);
		expect(callback).toHaveBeenCalledWith(error, "stats");
	});

	it("watches with default watchOptions when watch is set and a callback is given", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack({ ...baseOptions(), watch: true }, callback);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({}, callback);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("passes custom watchOptions to compiler.watch", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const callback = jest.fn();
		const watchOptions = { aggregateTimeout: 123 };

		webpack({ ...baseOptions(), watch: true, watchOptions }, callback);

		expect(watchSpy).toHaveBeenCalledWith(watchOptions, callback);
	});

	it("watches a MultiCompiler if any config has watch set", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack(
			[
				baseOptions(),
				{ ...baseOptions(), watch: true, watchOptions: { poll: 100 } }
			],
			callback
		);

		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(runSpy).not.toHaveBeenCalled();
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{}, { poll: 100 }], callback);
	});

	it("runs a MultiCompiler if no config has watch set", () => {
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, "multi-stats");
			});
		jest
			.spyOn(MultiCompiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb(null);
			});
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const callback = jest.fn();

		webpack([baseOptions(), baseOptions()], callback);

		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, "multi-stats");
	});

	it("emits a deprecation when watch is set without a callback", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);

		const compiler = webpack({ ...baseOptions(), watch: true });

		expect(compiler).toBeInstanceOf(Compiler);
		expect(deprecateSpy).toHaveBeenCalledTimes(1);
		expect(deprecateSpy.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("does not emit a deprecation when watch is not set and there is no callback", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);

		webpack(baseOptions());

		expect(deprecateSpy).not.toHaveBeenCalled();
	});

	it("emits a deprecation when the pre-compiled schema check disagrees with the real schema", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(fn => fn);

		jest.isolateModules(() => {
			jest.doMock("../schemas/WebpackOptions.check", () => jest.fn(() => false));
			const isolatedWebpack = require("../lib/webpack");
			const compiler = isolatedWebpack(baseOptions());
			expect(compiler).toBeDefined();
		});
		jest.dontMock("../schemas/WebpackOptions.check");

		const codes = deprecateSpy.mock.calls.map(call => call[2]);
		expect(codes).toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
	});
});
