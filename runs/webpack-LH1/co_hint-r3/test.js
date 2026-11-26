const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra) => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js",
	...extra
});

describe("webpack() -> create", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe("without callback", () => {
		it("returns a Compiler for a single options object", () => {
			const compiler = webpack(baseOptions());
			expect(compiler).toBeInstanceOf(Compiler);
			expect(compiler).not.toBeInstanceOf(MultiCompiler);
			expect(compiler.options.context).toBe(__dirname);
			expect(compiler.options.mode).toBe("none");
		});

		it("returns a MultiCompiler for an array of options", () => {
			const compiler = webpack([
				baseOptions({ name: "a" }),
				baseOptions({ name: "b" })
			]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(2);
			expect(compiler.compilers[0].options.name).toBe("a");
			expect(compiler.compilers[1].options.name).toBe("b");
		});

		it("throws a validation error for invalid options", () => {
			expect(() =>
				webpack({ mode: "none", thisOptionDoesNotExist: true })
			).toThrow(/Invalid configuration object/);
		});

		it("throws a validation error if one of multiple configs is invalid", () => {
			expect(() =>
				webpack([baseOptions(), { mode: "none", thisOptionDoesNotExist: true }])
			).toThrow(/Invalid configuration object/);
		});

		it("still returns the compiler when watch is set (deprecation only)", () => {
			jest.spyOn(process, "emitWarning").mockImplementation(() => {});
			const compiler = webpack(baseOptions({ watch: true }));
			expect(compiler).toBeInstanceOf(Compiler);
		});

		it("does not call run or watch on the compiler", () => {
			const run = jest.spyOn(Compiler.prototype, "run").mockImplementation();
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation();
			webpack(baseOptions());
			expect(run).not.toHaveBeenCalled();
			expect(watch).not.toHaveBeenCalled();
		});
	});

	describe("with callback", () => {
		it("runs and closes the compiler when watch is not set", () => {
			const stats = { fake: "stats" };
			const run = jest
				.spyOn(Compiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(null, stats);
				});
			const close = jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb();
				});
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation();
			const callback = jest.fn();

			const compiler = webpack(baseOptions(), callback);

			expect(compiler).toBeInstanceOf(Compiler);
			expect(run).toHaveBeenCalledTimes(1);
			expect(close).toHaveBeenCalledTimes(1);
			expect(watch).not.toHaveBeenCalled();
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBeFalsy();
			expect(callback.mock.calls[0][1]).toBe(stats);
		});

		it("passes the run error to the callback", () => {
			const error = new Error("run failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
				cb(error, undefined);
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb();
				});
			const callback = jest.fn();

			webpack(baseOptions(), callback);

			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBe(error);
		});

		it("passes the close error to the callback when run succeeded", () => {
			const error = new Error("close failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
				cb(null, {});
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(error);
				});
			const callback = jest.fn();

			webpack(baseOptions(), callback);

			expect(callback.mock.calls[0][0]).toBe(error);
		});

		it("watches with the given watchOptions when watch is true", () => {
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const run = jest.spyOn(Compiler.prototype, "run").mockImplementation();
			const callback = jest.fn();

			const compiler = webpack(
				baseOptions({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
				callback
			);

			expect(compiler).toBeInstanceOf(Compiler);
			expect(run).not.toHaveBeenCalled();
			expect(watch).toHaveBeenCalledTimes(1);
			expect(watch.mock.calls[0][0]).toEqual(
				expect.objectContaining({ aggregateTimeout: 123 })
			);
			expect(watch.mock.calls[0][1]).toBe(callback);
		});

		it("watches with default (empty) watchOptions when none are given", () => {
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			webpack(baseOptions({ watch: true }), jest.fn());
			expect(watch).toHaveBeenCalledTimes(1);
			expect(typeof watch.mock.calls[0][0]).toBe("object");
		});

		it("watches a MultiCompiler if any config has watch set", () => {
			const watch = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const run = jest.spyOn(MultiCompiler.prototype, "run").mockImplementation();
			const callback = jest.fn();

			const compiler = webpack(
				[
					baseOptions({ name: "a" }),
					baseOptions({ name: "b", watch: true, watchOptions: { poll: 50 } })
				],
				callback
			);

			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(run).not.toHaveBeenCalled();
			expect(watch).toHaveBeenCalledTimes(1);
			const [watchOptions, cb] = watch.mock.calls[0];
			expect(Array.isArray(watchOptions)).toBe(true);
			expect(watchOptions).toHaveLength(2);
			expect(watchOptions[0]).toEqual({});
			expect(watchOptions[1]).toEqual({ poll: 50 });
			expect(cb).toBe(callback);
		});

		it("runs a MultiCompiler if no config has watch set", () => {
			const run = jest
				.spyOn(MultiCompiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(null, "multi-stats");
				});
			jest
				.spyOn(MultiCompiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb();
				});
			const watch = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation();
			const callback = jest.fn();

			webpack([baseOptions(), baseOptions()], callback);

			expect(run).toHaveBeenCalledTimes(1);
			expect(watch).not.toHaveBeenCalled();
			expect(callback.mock.calls[0][1]).toBe("multi-stats");
		});

		it("returns null and reports validation errors via the callback asynchronously", (done) => {
			const callback = jest.fn((err) => {
				try {
					expect(err).toBeInstanceOf(Error);
					expect(err.message).toMatch(/Invalid configuration object/);
					done();
				} catch (e) {
					done(e);
				}
			});

			const result = webpack(
				{ mode: "none", thisOptionDoesNotExist: true },
				callback
			);

			expect(result).toBeNull();
			// callback is deferred via process.nextTick
			expect(callback).not.toHaveBeenCalled();
		});
	});

	describe("schema check fallback", () => {
		it("does not emit the pre-compiled schema deprecation for valid options", () => {
			const deprecate = jest.spyOn(util, "deprecate");
			webpack(baseOptions());
			const codes = deprecate.mock.calls.map((c) => c[2]);
			expect(codes).not.toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
		});
	});
});
