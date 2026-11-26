const path = require("path");
const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseConfig = (extra = {}) => ({
	mode: "none",
	context: path.resolve(__dirname),
	entry: "./foo.js",
	...extra
});

describe("webpack (create)", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe("without callback", () => {
		it("returns a Compiler for a single options object", () => {
			const deprecate = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => () => {});
			const compiler = webpack(baseConfig());
			expect(compiler).toBeInstanceOf(Compiler);
			expect(compiler).not.toBeInstanceOf(MultiCompiler);
			expect(deprecate).not.toHaveBeenCalled();
		});

		it("returns a MultiCompiler for an array of options", () => {
			const compiler = webpack([baseConfig(), baseConfig({ name: "second" })]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(2);
			expect(compiler.compilers[1].name).toBe("second");
		});

		it("applies the options to the created compiler", () => {
			const compiler = webpack(baseConfig({ name: "my-compiler" }));
			expect(compiler.name).toBe("my-compiler");
			expect(compiler.options.mode).toBe("none");
		});

		it("throws on invalid options", () => {
			expect(() => webpack({ entry: 123 })).toThrow();
		});

		it("throws on invalid options inside an array", () => {
			expect(() => webpack([baseConfig(), { entry: 123 }])).toThrow();
		});

		it("emits a deprecation when watch is set without a callback", () => {
			const deprecate = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => () => {});
			const compiler = webpack(baseConfig({ watch: true }));
			expect(compiler).toBeInstanceOf(Compiler);
			expect(deprecate).toHaveBeenCalledTimes(1);
			expect(deprecate.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
		});

		it("emits a deprecation when any config in an array has watch set", () => {
			const deprecate = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => () => {});
			const compiler = webpack([baseConfig(), baseConfig({ watch: true })]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(deprecate).toHaveBeenCalledTimes(1);
			expect(deprecate.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
		});
	});

	describe("with callback", () => {
		it("calls compiler.watch with watchOptions when watch is true", () => {
			const fakeWatching = {};
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => fakeWatching);
			const run = jest
				.spyOn(Compiler.prototype, "run")
				.mockImplementation(() => {});
			const callback = jest.fn();
			const compiler = webpack(
				baseConfig({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
				callback
			);
			expect(compiler).toBeInstanceOf(Compiler);
			expect(watch).toHaveBeenCalledTimes(1);
			expect(watch.mock.calls[0][0]).toEqual({ aggregateTimeout: 123 });
			expect(watch.mock.calls[0][1]).toBe(callback);
			expect(run).not.toHaveBeenCalled();
		});

		it("defaults watchOptions to an empty object", () => {
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			webpack(baseConfig({ watch: true }), jest.fn());
			expect(watch.mock.calls[0][0]).toEqual({});
		});

		it("calls MultiCompiler.watch with an array of watchOptions", () => {
			const watch = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const callback = jest.fn();
			const compiler = webpack(
				[baseConfig(), baseConfig({ watch: true, watchOptions: { poll: 100 } })],
				callback
			);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(watch).toHaveBeenCalledTimes(1);
			expect(watch.mock.calls[0][0]).toEqual([{}, { poll: 100 }]);
			expect(watch.mock.calls[0][1]).toBe(callback);
		});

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
					cb(null);
				});
			const watch = jest.spyOn(Compiler.prototype, "watch");
			const callback = jest.fn();
			const compiler = webpack(baseConfig(), callback);
			expect(compiler).toBeInstanceOf(Compiler);
			expect(run).toHaveBeenCalledTimes(1);
			expect(close).toHaveBeenCalledTimes(1);
			expect(watch).not.toHaveBeenCalled();
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(null, stats);
		});

		it("passes the run error to the callback", () => {
			const runErr = new Error("run failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
				cb(runErr, undefined);
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(null);
				});
			const callback = jest.fn();
			webpack(baseConfig(), callback);
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBe(runErr);
		});

		it("passes the close error to the callback when run succeeds", () => {
			const closeErr = new Error("close failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
				cb(null, "stats");
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(closeErr);
				});
			const callback = jest.fn();
			webpack(baseConfig(), callback);
			expect(callback).toHaveBeenCalledWith(closeErr, "stats");
		});

		it("runs a MultiCompiler when watch is not set", () => {
			const run = jest
				.spyOn(MultiCompiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(null, "multi-stats");
				});
			jest
				.spyOn(MultiCompiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(null);
				});
			const callback = jest.fn();
			const compiler = webpack([baseConfig(), baseConfig()], callback);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(run).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(null, "multi-stats");
		});

		it("does not emit the watch-without-callback deprecation", () => {
			const deprecate = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => () => {});
			jest.spyOn(Compiler.prototype, "watch").mockImplementation(() => ({}));
			webpack(baseConfig({ watch: true }), jest.fn());
			expect(deprecate).not.toHaveBeenCalled();
		});

		it("reports invalid options asynchronously through the callback and returns null", done => {
			const callback = jest.fn(err => {
				try {
					expect(err).toBeInstanceOf(Error);
					done();
				} catch (e) {
					done(e);
				}
			});
			const result = webpack({ entry: 123 }, callback);
			expect(result).toBeNull();
			expect(callback).not.toHaveBeenCalled();
		});
	});
});
