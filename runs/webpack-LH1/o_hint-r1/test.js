const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = () => ({
	mode: "none",
	context: __dirname,
	entry: "./index.js",
	output: { path: __dirname + "/dist-tgtg" }
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("returns a Compiler for a single options object without callback", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("returns a MultiCompiler for an array of options without callback", () => {
		const compiler = webpack([baseOptions(), baseOptions()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
	});

	it("throws on invalid options when no callback is given", () => {
		expect(() => webpack({ unknownOption: true })).toThrow();
	});

	it("throws on invalid options inside an array when no callback is given", () => {
		expect(() => webpack([baseOptions(), { unknownOption: true }])).toThrow();
	});

	it("passes the validation error to the callback and returns null", (done) => {
		const result = webpack({ unknownOption: true }, (err) => {
			try {
				expect(err).toBeInstanceOf(Error);
				done();
			} catch (e) {
				done(e);
			}
		});
		expect(result).toBeNull();
	});

	it("runs and closes the compiler when watch is not set", (done) => {
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, "fake-stats");
			});
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const closeSpy = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb(null);
			});

		const compiler = webpack(baseOptions(), (err, stats) => {
			try {
				expect(err).toBeFalsy();
				expect(stats).toBe("fake-stats");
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

	it("forwards run errors to the callback", (done) => {
		const error = new Error("run failed");
		jest.spyOn(Compiler.prototype, "run").mockImplementation(function (cb) {
			cb(error, undefined);
		});
		jest.spyOn(Compiler.prototype, "close").mockImplementation(function (cb) {
			cb(null);
		});
		webpack(baseOptions(), (err) => {
			try {
				expect(err).toBe(error);
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("calls compiler.watch with default empty watchOptions when watch is true", () => {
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
		expect(watchSpy.mock.calls[0][0]).toEqual({});
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("passes provided watchOptions to compiler.watch", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});

		webpack(
			{ ...baseOptions(), watch: true, watchOptions: { aggregateTimeout: 123 } },
			jest.fn()
		);

		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual({ aggregateTimeout: 123 });
	});

	it("watches a MultiCompiler if some config has watch and passes array of watchOptions", () => {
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
				{ ...baseOptions(), watch: true, watchOptions: { aggregateTimeout: 50 } }
			],
			callback
		);

		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual([{}, { aggregateTimeout: 50 }]);
		expect(watchSpy.mock.calls[0][1]).toBe(callback);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("runs a MultiCompiler when no config has watch", (done) => {
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(function (cb) {
				cb(null, "multi-stats");
			});
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		jest
			.spyOn(MultiCompiler.prototype, "close")
			.mockImplementation(function (cb) {
				cb(null);
			});

		webpack([baseOptions(), baseOptions()], (err, stats) => {
			try {
				expect(err).toBeFalsy();
				expect(stats).toBe("multi-stats");
				expect(runSpy).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			} catch (e) {
				done(e);
			}
		});
	});

	it("still returns the compiler when watch is set but no callback is given", () => {
		jest.spyOn(process, "emitWarning").mockImplementation(() => {});
		const compiler = webpack({ ...baseOptions(), watch: true });
		expect(compiler).toBeInstanceOf(Compiler);
	});
});
