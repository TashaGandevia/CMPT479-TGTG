const path = require("path");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: path.resolve(__dirname),
	entry: "./index.js",
	output: { path: path.resolve(__dirname, "dist-create-test") },
	...extra
});

describe("create (via webpack)", () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	describe("single options object", () => {
		it("creates a Compiler for a valid options object", () => {
			const compiler = webpack(baseOptions());
			expect(compiler).toBeInstanceOf(Compiler);
			expect(compiler).not.toBeInstanceOf(MultiCompiler);
		});

		it("applies the given options to the compiler", () => {
			const compiler = webpack(baseOptions());
			expect(compiler.options.mode).toBe("none");
			expect(compiler.options.context).toBe(path.resolve(__dirname));
		});

		it("throws a validation error for invalid options (no callback)", () => {
			expect(() => webpack({ entry: 123 })).toThrow();
			try {
				webpack({ entry: 123 });
			} catch (err) {
				expect(err.name).toBe("ValidationError");
			}
		});

		it("throws for unknown properties", () => {
			expect(() => webpack(baseOptions({ unknownOption: true }))).toThrow(
				/unknownOption/
			);
		});

		it("runs the compiler and passes stats to the callback when watch is falsy", (done) => {
			const run = jest
				.spyOn(Compiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(null, "fake-stats");
				});
			const close = jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(null);
				});
			const watchSpy = jest.spyOn(Compiler.prototype, "watch");

			const compiler = webpack(baseOptions(), (err, stats) => {
				expect(err).toBeNull();
				expect(stats).toBe("fake-stats");
				expect(run).toHaveBeenCalledTimes(1);
				expect(close).toHaveBeenCalledTimes(1);
				expect(watchSpy).not.toHaveBeenCalled();
				done();
			});
			expect(compiler).toBeInstanceOf(Compiler);
		});

		it("propagates run error to the callback", (done) => {
			const error = new Error("run failed");
			jest
				.spyOn(Compiler.prototype, "run")
				.mockImplementation(function (cb) {
					cb(error, undefined);
				});
			jest
				.spyOn(Compiler.prototype, "close")
				.mockImplementation(function (cb) {
					cb(null);
				});
			webpack(baseOptions(), (err) => {
				expect(err).toBe(error);
				done();
			});
		});

		it("calls compiler.watch with watchOptions when watch is true and a callback is given", () => {
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const run = jest.spyOn(Compiler.prototype, "run");
			const callback = jest.fn();

			const compiler = webpack(
				baseOptions({ watch: true, watchOptions: { aggregateTimeout: 7 } }),
				callback
			);
			expect(compiler).toBeInstanceOf(Compiler);
			expect(watch).toHaveBeenCalledTimes(1);
			expect(watch).toHaveBeenCalledWith({ aggregateTimeout: 7 }, callback);
			expect(run).not.toHaveBeenCalled();
		});

		it("uses an empty object as watchOptions when none given", () => {
			const watch = jest
				.spyOn(Compiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const callback = jest.fn();
			webpack(baseOptions({ watch: true }), callback);
			expect(watch).toHaveBeenCalledWith({}, callback);
		});

		it("passes validation errors to the callback asynchronously and returns null", (done) => {
			let sync = true;
			const result = webpack({ entry: 123 }, (err) => {
				expect(sync).toBe(false);
				expect(err).toBeInstanceOf(Error);
				expect(err.name).toBe("ValidationError");
				done();
			});
			sync = false;
			expect(result).toBeNull();
		});

		it("emits a deprecation warning when watch is set without a callback", () => {
			const emitWarning = jest
				.spyOn(process, "emitWarning")
				.mockImplementation(() => {});
			const compiler = webpack(baseOptions({ watch: true }));
			expect(compiler).toBeInstanceOf(Compiler);
			const found = emitWarning.mock.calls.some(
				(args) =>
					args.includes("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK") ||
					(typeof args[0] === "string" && /'callback' argument/.test(args[0]))
			);
			expect(found).toBe(true);
		});
	});

	describe("array of options", () => {
		it("creates a MultiCompiler", () => {
			const compiler = webpack([
				baseOptions({ name: "a" }),
				baseOptions({ name: "b" })
			]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(2);
			expect(compiler.compilers[0]).toBeInstanceOf(Compiler);
			expect(compiler.compilers[0].name).toBe("a");
			expect(compiler.compilers[1].name).toBe("b");
		});

		it("creates a MultiCompiler for an empty array", () => {
			const compiler = webpack([]);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(compiler.compilers).toHaveLength(0);
		});

		it("throws if any element is invalid", () => {
			expect(() => webpack([baseOptions(), { entry: 123 }])).toThrow();
		});

		it("passes validation error to callback and returns null for invalid array", (done) => {
			const result = webpack([baseOptions(), { entry: 123 }], (err) => {
				expect(err).toBeInstanceOf(Error);
				done();
			});
			expect(result).toBeNull();
		});

		it("watches with an array of watchOptions when any config has watch set", () => {
			const watch = jest
				.spyOn(MultiCompiler.prototype, "watch")
				.mockImplementation(() => ({}));
			const run = jest.spyOn(MultiCompiler.prototype, "run");
			const callback = jest.fn();

			const compiler = webpack(
				[
					baseOptions({ watch: true, watchOptions: { aggregateTimeout: 5 } }),
					baseOptions()
				],
				callback
			);
			expect(compiler).toBeInstanceOf(MultiCompiler);
			expect(watch).toHaveBeenCalledTimes(1);
			expect(watch).toHaveBeenCalledWith([{ aggregateTimeout: 5 }, {}], callback);
			expect(run).not.toHaveBeenCalled();
		});

		it("runs when no config has watch set", (done) => {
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
			const watch = jest.spyOn(MultiCompiler.prototype, "watch");

			webpack([baseOptions(), baseOptions()], (err, stats) => {
				expect(err).toBeNull();
				expect(stats).toBe("multi-stats");
				expect(run).toHaveBeenCalledTimes(1);
				expect(watch).not.toHaveBeenCalled();
				done();
			});
		});
	});
});
