const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseConfig = () => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js"
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object", () => {
		const compiler = webpack(baseConfig());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler.options.mode).toBe("none");
	});

	it("creates a MultiCompiler for an array of options", () => {
		const compiler = webpack([baseConfig(), baseConfig()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ invalidOption: true })).toThrow(
			/Invalid configuration object/
		);
	});

	it("throws a validation error if any array item is invalid", () => {
		expect(() => webpack([baseConfig(), { invalidOption: true }])).toThrow(
			/Invalid configuration object/
		);
	});

	it("passes validation errors to the callback and returns null", done => {
		const result = webpack({ invalidOption: true }, err => {
			try {
				expect(err).toBeInstanceOf(Error);
				expect(err.message).toMatch(/Invalid configuration object/);
				done();
			} catch (e) {
				done(e);
			}
		});
		expect(result).toBeNull();
	});

	it("runs the compiler and closes it when watch is not set and callback is given", done => {
		const stats = { fake: "stats" };
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(null, stats);
		});
		const closeSpy = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb();
			});
		const watchSpy = jest.spyOn(Compiler.prototype, "watch");

		const compiler = webpack(baseConfig(), (err, result) => {
			try {
				expect(err).toBeFalsy();
				expect(result).toBe(stats);
				expect(closeSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			} catch (e) {
				done(e);
			}
		});
		expect(compiler).toBeInstanceOf(Compiler);
	});

	it("propagates run errors to the callback", done => {
		const error = new Error("run failed");
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(error, undefined);
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb();
		});
		webpack(baseConfig(), err => {
			try {
				expect(err).toBe(error);
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("calls compiler.watch with watchOptions when watch is true and callback is given", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest.spyOn(Compiler.prototype, "run");
		const cb = jest.fn();
		const compiler = webpack(
			{
				...baseConfig(),
				watch: true,
				watchOptions: { aggregateTimeout: 123 }
			},
			cb
		);
		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({ aggregateTimeout: 123 }, cb);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("uses empty watchOptions by default when watching", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const cb = jest.fn();
		webpack({ ...baseConfig(), watch: true }, cb);
		expect(watchSpy).toHaveBeenCalledWith({}, cb);
	});

	it("watches a MultiCompiler if any config has watch set", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const cb = jest.fn();
		const compiler = webpack(
			[
				baseConfig(),
				{ ...baseConfig(), watch: true, watchOptions: { aggregateTimeout: 5 } }
			],
			cb
		);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{}, { aggregateTimeout: 5 }], cb);
	});

	it("emits a deprecation when watch is set without a callback", () => {
		const deprecated = jest.fn();
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(() => deprecated);
		const compiler = webpack({ ...baseConfig(), watch: true });
		expect(compiler).toBeInstanceOf(Compiler);
		expect(deprecateSpy).toHaveBeenCalledWith(
			expect.any(Function),
			expect.stringContaining("'callback' argument"),
			"DEP_WEBPACK_WATCH_WITHOUT_CALLBACK"
		);
		expect(deprecated).toHaveBeenCalledTimes(1);
	});

	it("does not emit a deprecation when watch is not set and no callback is given", () => {
		const deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation(() => jest.fn());
		webpack(baseConfig());
		expect(deprecateSpy).not.toHaveBeenCalled();
	});
});
