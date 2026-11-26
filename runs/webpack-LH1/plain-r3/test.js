const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseConfig = () => ({
	mode: "none",
	target: "node",
	context: __dirname,
	entry: "./index.js"
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object without callback", () => {
		const compiler = webpack(baseConfig());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("creates a MultiCompiler for an array of options without callback", () => {
		const compiler = webpack([baseConfig(), baseConfig()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		expect(compiler.compilers[0]).toBeInstanceOf(Compiler);
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ ...baseConfig(), unknownOption: true })).toThrow();
	});

	it("throws for invalid options inside an array", () => {
		expect(() =>
			webpack([baseConfig(), { ...baseConfig(), unknownOption: true }])
		).toThrow();
	});

	it("passes validation errors to the callback and returns null", done => {
		const result = webpack({ ...baseConfig(), unknownOption: true }, err => {
			expect(err).toBeInstanceOf(Error);
			done();
		});
		expect(result).toBeNull();
	});

	it("runs the compiler and closes it when watch is not set", done => {
		const stats = { fake: "stats" };
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, stats);
			});
		const closeSpy = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb();
			});
		const watchSpy = jest.spyOn(Compiler.prototype, "watch");

		const compiler = webpack(baseConfig(), (err, s) => {
			expect(err).toBeFalsy();
			expect(s).toBe(stats);
			expect(runSpy).toHaveBeenCalledTimes(1);
			expect(closeSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy).not.toHaveBeenCalled();
			done();
		});
		expect(compiler).toBeInstanceOf(Compiler);
	});

	it("forwards run errors to the callback", done => {
		const error = new Error("run failed");
		jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(error);
			});
		jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb();
			});
		webpack(baseConfig(), err => {
			expect(err).toBe(error);
			done();
		});
	});

	it("calls compiler.watch with watchOptions when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest.spyOn(Compiler.prototype, "run");
		const callback = jest.fn();
		const watchOptions = { aggregateTimeout: 123 };

		const compiler = webpack(
			{ ...baseConfig(), watch: true, watchOptions },
			callback
		);
		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual(watchOptions);
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("uses empty watchOptions when none are given", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		webpack({ ...baseConfig(), watch: true }, jest.fn());
		expect(watchSpy.mock.calls[0][0]).toEqual({});
	});

	it("watches a MultiCompiler if any config has watch set", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const callback = jest.fn();
		const compiler = webpack(
			[
				baseConfig(),
				{ ...baseConfig(), watch: true, watchOptions: { poll: 100 } }
			],
			callback
		);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual([{}, { poll: 100 }]);
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
	});

	it("runs a MultiCompiler when no config has watch set", done => {
		const stats = { fake: "multistats" };
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, stats);
			});
		jest
			.spyOn(MultiCompiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb();
			});
		const watchSpy = jest.spyOn(MultiCompiler.prototype, "watch");
		const compiler = webpack([baseConfig(), baseConfig()], (err, s) => {
			expect(err).toBeFalsy();
			expect(s).toBe(stats);
			expect(runSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy).not.toHaveBeenCalled();
			done();
		});
		expect(compiler).toBeInstanceOf(MultiCompiler);
	});
});
