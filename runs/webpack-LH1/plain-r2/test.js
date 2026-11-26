const path = require("path");
const os = require("os");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: __dirname,
	entry: "./entry.js",
	output: { path: path.join(os.tmpdir(), "webpack-LH1-out") },
	...extra
});

describe("webpack() create behaviour", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("returns a Compiler for a single options object (no callback)", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("returns a MultiCompiler for an array of options (no callback)", () => {
		const compiler = webpack([baseOptions(), baseOptions()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		expect(compiler.compilers[0]).toBeInstanceOf(Compiler);
	});

	it("throws a validation error synchronously for invalid options without callback", () => {
		expect(() => webpack({ foo: 1 })).toThrow(/Invalid configuration object/);
	});

	it("throws a validation error for invalid options inside an array", () => {
		expect(() => webpack([baseOptions(), { foo: 1 }])).toThrow(
			/Invalid configuration object/
		);
	});

	it("passes invalid options errors to the callback and returns null", done => {
		const result = webpack({ foo: 1 }, err => {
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

	it("runs and closes the compiler when watch is not set and a callback is given", done => {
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
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));

		const compiler = webpack(baseOptions(), (err, result) => {
			try {
				expect(err).toBeFalsy();
				expect(result).toBe(stats);
				expect(runSpy).toHaveBeenCalledTimes(1);
				expect(closeSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			} catch (e) {
				done(e);
			}
		});
		expect(compiler).toBeInstanceOf(Compiler);
	});

	it("forwards run errors to the callback", done => {
		const error = new Error("run failed");
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(error, undefined);
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb();
		});
		webpack(baseOptions(), err => {
			try {
				expect(err).toBe(error);
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("uses compiler.watch with watchOptions when watch is true and a callback is given", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack(
			baseOptions({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
			callback
		);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).not.toHaveBeenCalled();
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual({ aggregateTimeout: 123 });
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
	});

	it("defaults watchOptions to an empty object when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		webpack(baseOptions({ watch: true }), jest.fn());
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual({});
	});

	it("watches a MultiCompiler with an array of watchOptions when any config has watch", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack(
			[
				baseOptions(),
				baseOptions({ watch: true, watchOptions: { poll: 500 } })
			],
			callback
		);

		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(runSpy).not.toHaveBeenCalled();
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual([{}, { poll: 500 }]);
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
	});

	it("runs a MultiCompiler when no config has watch set", done => {
		const stats = { fake: "multi-stats" };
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
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));

		webpack([baseOptions(), baseOptions()], (err, result) => {
			try {
				expect(err).toBeFalsy();
				expect(result).toBe(stats);
				expect(runSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			} catch (e) {
				done(e);
			}
		});
	});
});
