const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: __dirname,
	entry: "./entry.js",
	...extra
});

describe("webpack() -> create", () => {
	afterEach(() => {
		jest.restoreAllMocks();
		jest.resetModules();
		jest.dontMock("../schemas/WebpackOptions.check");
	});

	describe("without callback", () => {
		it("returns a Compiler for a single options object", () => {
			const compiler = webpack(baseOptions());
			expect(compiler).toBeInstanceOf(Compiler);
			expect(compiler).not.toBeInstanceOf(MultiCompiler);
		});

		it("returns a MultiCompiler for an array of options", () => {
			const compiler = webpack([baseOptions(), baseOptions()]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(2);
			for (const c of compiler.compilers) {
				expect(c).toBeInstanceOf(Compiler);
			}
		});

		it("throws on invalid options", () => {
			expect(() => webpack({ mode: "invalid-mode" })).toThrow();
		});

		it("throws on invalid options inside an array", () => {
			expect(() => webpack([baseOptions(), { mode: "invalid-mode" }])).toThrow();
		});

		it("does not emit the watch deprecation when watch is not set", () => {
			const spy = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => jest.fn());
			webpack(baseOptions());
			expect(spy).not.toHaveBeenCalled();
		});

		it("emits the watch-without-callback deprecation when watch is true", () => {
			const inner = jest.fn();
			const spy = jest.spyOn(util, "deprecate").mockImplementation(() => inner);
			const compiler = webpack(baseOptions({ watch: true }));
			expect(compiler).toBeInstanceOf(Compiler);
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
			expect(inner).toHaveBeenCalledTimes(1);
		});

		it("emits the deprecation when any config in an array has watch", () => {
			const inner = jest.fn();
			const spy = jest.spyOn(util, "deprecate").mockImplementation(() => inner);
			webpack([baseOptions(), baseOptions({ watch: true })]);
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
		});
	});

	describe("with callback", () => {
		it("returns null and passes validation error to the callback asynchronously", (done) => {
			let sync = true;
			const result = webpack({ mode: "invalid-mode" }, (err) => {
				expect(sync).toBe(false);
				expect(err).toBeInstanceOf(Error);
				done();
			});
			sync = false;
			expect(result).toBeNull();
		});

		it("runs the compiler and closes it, passing stats to callback", (done) => {
			jest.spyOn(Compiler.prototype, "run").mockImplementation((cb) => {
				cb(null, "the-stats");
			});
			const closeSpy = jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation((cb) => cb());
			const watchSpy = jest.spyOn(Compiler.prototype, "watch");
			const compiler = webpack(baseOptions(), (err, stats) => {
				expect(err).toBeFalsy();
				expect(stats).toBe("the-stats");
				expect(closeSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			});
			expect(compiler).toBeInstanceOf(Compiler);
		});

		it("forwards the run error to the callback", (done) => {
			const error = new Error("run failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation((cb) => {
				cb(error, undefined);
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation((cb) => cb());
			webpack(baseOptions(), (err) => {
				expect(err).toBe(error);
				done();
			});
		});

		it("forwards the close error when run succeeded", (done) => {
			const error = new Error("close failed");
			jest.spyOn(Compiler.prototype, "run").mockImplementation((cb) => {
				cb(null, "stats");
			});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation((cb) => cb(error));
			webpack(baseOptions(), (err) => {
				expect(err).toBe(error);
				done();
			});
		});

		it("calls compiler.watch with default {} watchOptions when watch is true", () => {
			const watchSpy = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const runSpy = jest.spyOn(Compiler.prototype, "run");
			const cb = jest.fn();
			const compiler = webpack(baseOptions({ watch: true }), cb);
			expect(compiler).toBeInstanceOf(Compiler);
			expect(watchSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy.mock.calls[0][0]).toEqual({});
			expect(watchSpy.mock.calls[0][1]).toBe(cb);
			expect(runSpy).not.toHaveBeenCalled();
		});

		it("passes the configured watchOptions to compiler.watch", () => {
			const watchSpy = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			webpack(
				baseOptions({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
				jest.fn()
			);
			expect(watchSpy.mock.calls[0][0]).toEqual({ aggregateTimeout: 123 });
		});

		it("does not emit the watch deprecation when callback is provided", () => {
			jest.spyOn(Compiler.prototype, "watch").mockImplementation(() => ({}));
			const spy = jest
				.spyOn(util, "deprecate")
				.mockImplementation(() => jest.fn());
			webpack(baseOptions({ watch: true }), jest.fn());
			expect(spy).not.toHaveBeenCalled();
		});

		it("watches a MultiCompiler with an array of watchOptions", () => {
			const watchSpy = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const cb = jest.fn();
			const compiler = webpack(
				[
					baseOptions({ watch: true, watchOptions: { poll: 100 } }),
					baseOptions()
				],
				cb
			);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(watchSpy).toHaveBeenCalledTimes(1);
			expect(watchSpy.mock.calls[0][0]).toEqual([{ poll: 100 }, {}]);
			expect(watchSpy.mock.calls[0][1]).toBe(cb);
		});

		it("runs a MultiCompiler when no config has watch", (done) => {
			jest.spyOn(MultiCompiler.prototype, "run").mockImplementation((cb) => {
				cb(null, "multi-stats");
			});
			jest
				.spyOn(MultiCompiler.prototype, "close")
				.mockImplementation((cb) => cb());
			const watchSpy = jest.spyOn(MultiCompiler.prototype, "watch");
			webpack([baseOptions(), baseOptions()], (err, stats) => {
				expect(err).toBeFalsy();
				expect(stats).toBe("multi-stats");
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			});
		});
	});

	describe("when the pre-compiled schema check disagrees with the real schema", () => {
		it("emits a deprecation warning but still creates the compiler", () => {
			jest.resetModules();
			jest.doMock("../schemas/WebpackOptions.check", () => () => false);
			const inner = jest.fn();
			const spy = jest.spyOn(util, "deprecate").mockImplementation(() => inner);
			let compiler;
			jest.isolateModules(() => {
				const isolatedWebpack = require("../lib/webpack");
				compiler = isolatedWebpack(baseOptions());
			});
			expect(compiler).toBeDefined();
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy.mock.calls[0][2]).toBe("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
			expect(inner).toHaveBeenCalledTimes(1);
		});

		it("throws the real validation error if the options are truly invalid", () => {
			jest.resetModules();
			jest.doMock("../schemas/WebpackOptions.check", () => () => false);
			jest.isolateModules(() => {
				const isolatedWebpack = require("../lib/webpack");
				expect(() => isolatedWebpack({ mode: "invalid-mode" })).toThrow();
			});
		});
	});
});
