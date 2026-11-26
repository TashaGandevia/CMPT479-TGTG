const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");
const webpack = require("../lib/webpack");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js",
	...extra
});

describe("webpack() create behaviour", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object without callback", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler.options.mode).toBe("none");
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

	it("throws a validation error for invalid single options when no callback is given", () => {
		expect(() => webpack({ mode: "not-a-mode" })).toThrow();
	});

	it("throws a validation error if any item in an array is invalid", () => {
		expect(() =>
			webpack([baseOptions(), { mode: "not-a-mode" }])
		).toThrow();
	});

	it("passes validation errors to the callback asynchronously and returns null", (done) => {
		let sync = true;
		const result = webpack({ mode: "not-a-mode" }, (err) => {
			expect(sync).toBe(false);
			expect(err).toBeTruthy();
			expect(err).toBeInstanceOf(Error);
			done();
		});
		sync = false;
		expect(result).toBeNull();
	});

	it("runs the compiler (not watch) when watch is falsy and a callback is given", (done) => {
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function run(cb) {
				cb(null, "stats");
			});
		const closeSpy = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function close(cb) {
				cb(null);
			});
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});

		const compiler = webpack(baseOptions(), (err, stats) => {
			try {
				expect(err).toBeNull();
				expect(stats).toBe("stats");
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

	it("combines run and close errors, preferring the run error", (done) => {
		const runError = new Error("run");
		jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function run(cb) {
				cb(runError, undefined);
			});
		jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function close(cb) {
				cb(new Error("close"));
			});
		webpack(baseOptions(), (err) => {
			try {
				expect(err).toBe(runError);
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("watches with default empty watchOptions when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(baseOptions({ watch: true }), cb);
		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({}, cb);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("passes provided watchOptions to compiler.watch", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const cb = jest.fn();
		webpack(
			baseOptions({ watch: true, watchOptions: { aggregateTimeout: 123 } }),
			cb
		);
		expect(watchSpy).toHaveBeenCalledWith({ aggregateTimeout: 123 }, cb);
	});

	it("watches a MultiCompiler if any config has watch enabled, with per-config watchOptions", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(
			[
				baseOptions({ watchOptions: { aggregateTimeout: 50 } }),
				baseOptions({ watch: true })
			],
			cb
		);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(runSpy).not.toHaveBeenCalled();
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{ aggregateTimeout: 50 }, {}], cb);
	});

	it("runs a MultiCompiler when no config has watch enabled", (done) => {
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(function run(cb) {
				cb(null, "multi-stats");
			});
		jest
			.spyOn(MultiCompiler.prototype, "close")
			.mockImplementation(function close(cb) {
				cb(null);
			});
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		webpack([baseOptions(), baseOptions()], (err, stats) => {
			try {
				expect(err).toBeNull();
				expect(stats).toBe("multi-stats");
				expect(runSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("still returns the compiler when watch is true but no callback is provided", () => {
		const compiler = webpack(baseOptions({ watch: true }));
		expect(compiler).toBeInstanceOf(Compiler);
	});
});
