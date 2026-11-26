const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	const baseConfig = (extra = {}) => ({
		mode: "none",
		context: __dirname,
		entry: "./entry.js",
		...extra
	});

	describe("single configuration without callback", () => {
		it("returns a Compiler instance", () => {
			const compiler = webpack(baseConfig());
			expect(compiler).toBeInstanceOf(Compiler);
			expect(compiler).not.toBeInstanceOf(MultiCompiler);
		});

		it("applies the given options to the compiler", () => {
			const compiler = webpack(baseConfig());
			expect(compiler.options.mode).toBe("none");
			expect(compiler.context).toBe(__dirname);
		});

		it("throws a validation error for invalid options", () => {
			expect(() => webpack({ mode: "not-a-valid-mode" })).toThrow(
				/Invalid configuration object/
			);
		});

		it("returns a compiler even if watch is set (deprecated without callback)", () => {
			const compiler = webpack(baseConfig({ watch: true }));
			expect(compiler).toBeInstanceOf(Compiler);
		});
	});

	describe("multiple configurations without callback", () => {
		it("returns a MultiCompiler instance", () => {
			const compiler = webpack([
				baseConfig({ name: "a" }),
				baseConfig({ name: "b" })
			]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(2);
			expect(compiler.compilers[0].name).toBe("a");
			expect(compiler.compilers[1].name).toBe("b");
		});

		it("throws a validation error if any configuration is invalid", () => {
			expect(() =>
				webpack([baseConfig(), { mode: "not-a-valid-mode" }])
			).toThrow(/Invalid configuration object/);
		});

		it("handles an empty array", () => {
			const compiler = webpack([]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(0);
		});
	});

	describe("with callback", () => {
		it("calls run and close and passes stats when watch is not set", done => {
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

			const compiler = webpack(baseConfig(), (err, result) => {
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

		it("propagates run error to the callback", done => {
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
				try {
					expect(err).toBe(error);
					done();
				} catch (e) {
					done(e);
				}
			});
		});

		it("calls watch with watchOptions when watch is true", () => {
			const watchSpy = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const runSpy = jest.spyOn(Compiler.prototype, "run");
			const callback = jest.fn();

			const compiler = webpack(
				baseConfig({ watch: true, watchOptions: { aggregateTimeout: 50 } }),
				callback
			);

			expect(compiler).toBeInstanceOf(Compiler);
			expect(watchSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy.mock.calls[0][0]).toEqual({ aggregateTimeout: 50 });
			expect(watchSpy.mock.calls[0][1]).toBe(callback);
			expect(runSpy).not.toHaveBeenCalled();
		});

		it("uses an empty object for watchOptions when none given", () => {
			const watchSpy = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const callback = jest.fn();

			webpack(baseConfig({ watch: true }), callback);

			expect(watchSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy.mock.calls[0][0]).toEqual({});
		});

		it("returns null and passes validation error to the callback asynchronously", done => {
			const callback = jest.fn(err => {
				try {
					expect(err).toBeInstanceOf(Error);
					expect(err.message).toMatch(/Invalid configuration object/);
					done();
				} catch (e) {
					done(e);
				}
			});
			const result = webpack({ mode: "not-a-valid-mode" }, callback);
			expect(result).toBeNull();
			// callback must be deferred
			expect(callback).not.toHaveBeenCalled();
		});

		it("returns a MultiCompiler for array options and runs it", done => {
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
			const watchSpy = jest.spyOn(MultiCompiler.prototype, "watch");

			const compiler = webpack([baseConfig(), baseConfig()], (err, result) => {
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
			expect(compiler).toBeInstanceOf(MultiCompiler);
		});

		it("watches a MultiCompiler if any configuration has watch set, with per-config watchOptions", () => {
			const watchSpy = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const callback = jest.fn();

			const compiler = webpack(
				[
					baseConfig({ watchOptions: { aggregateTimeout: 10 } }),
					baseConfig({ watch: true })
				],
				callback
			);

			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(watchSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy.mock.calls[0][0]).toEqual([
				{ aggregateTimeout: 10 },
				{}
			]);
			expect(watchSpy.mock.calls[0][1]).toBe(callback);
		});

		it("does not watch a MultiCompiler if no configuration has watch set", done => {
			const watchSpy = jest.spyOn(MultiCompiler.prototype, "watch");
			jest
				.spyOn(MultiCompiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(null, {});
				});
			jest
				.spyOn(MultiCompiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb();
				});

			webpack([baseConfig(), baseConfig({ watch: false })], () => {
				try {
					expect(watchSpy).not.toHaveBeenCalled();
					done();
				} catch (e) {
					done(e);
				}
			});
		});
	});
});
