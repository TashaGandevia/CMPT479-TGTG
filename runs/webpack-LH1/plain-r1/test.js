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
	let deprecateSpy;

	beforeEach(() => {
		deprecateSpy = jest
			.spyOn(util, "deprecate")
			.mockImplementation((fn) => fn);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	it("creates a Compiler for a single options object", () => {
		const compiler = webpack(baseConfig());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("creates a MultiCompiler for an array of options", () => {
		const compiler = webpack([baseConfig(), baseConfig()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
		compiler.compilers.forEach((c) => expect(c).toBeInstanceOf(Compiler));
	});

	it("throws for invalid options when no callback is given", () => {
		expect(() => webpack({ invalidOption: true })).toThrow();
	});

	it("throws for invalid options inside an array when no callback is given", () => {
		expect(() => webpack([baseConfig(), { invalidOption: true }])).toThrow();
	});

	it("passes validation errors to the callback and returns null", (done) => {
		const result = webpack({ invalidOption: true }, (err) => {
			try {
				expect(err).toBeTruthy();
				expect(err).toBeInstanceOf(Error);
				done();
			} catch (e) {
				done(e);
			}
		});
		expect(result).toBeNull();
	});

	it("does not emit the pre-compiled schema deprecation for valid options", () => {
		webpack(baseConfig());
		expect(deprecateSpy).not.toHaveBeenCalled();
	});

	it("runs the compiler and calls the callback when watch is not set", () => {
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
			.mockImplementation(() => ({}));
		const callback = jest.fn();

		const compiler = webpack(baseConfig(), callback);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(closeSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, "stats");
	});

	it("calls compiler.watch with the given watchOptions when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const callback = jest.fn();

		const compiler = webpack(
			{ ...baseConfig(), watch: true, watchOptions: { aggregateTimeout: 100 } },
			callback
		);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).not.toHaveBeenCalled();
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith({ aggregateTimeout: 100 }, callback);
	});

	it("uses empty watchOptions by default when watch is true", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const callback = jest.fn();

		webpack({ ...baseConfig(), watch: true }, callback);

		expect(watchSpy).toHaveBeenCalledWith({}, callback);
	});

	it("watches a MultiCompiler if any config has watch set, with per-config watchOptions", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => ({}));
		const callback = jest.fn();

		const compiler = webpack(
			[
				baseConfig(),
				{ ...baseConfig(), watch: true, watchOptions: { poll: 500 } }
			],
			callback
		);

		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).toHaveBeenCalledWith([{}, { poll: 500 }], callback);
	});

	it("runs a MultiCompiler when no config has watch set", () => {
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
			.mockImplementation(() => ({}));
		const callback = jest.fn();

		webpack([baseConfig(), baseConfig()], callback);

		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledWith(null, "multi-stats");
	});

	it("emits a deprecation warning when watch is set without a callback", () => {
		const compiler = webpack({ ...baseConfig(), watch: true });

		expect(compiler).toBeInstanceOf(Compiler);
		expect(deprecateSpy).toHaveBeenCalledTimes(1);
		expect(deprecateSpy.mock.calls[0][2]).toBe("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("does not emit a watch deprecation warning when watch is not set and no callback is given", () => {
		webpack(baseConfig());
		const codes = deprecateSpy.mock.calls.map((c) => c[2]);
		expect(codes).not.toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});
});
