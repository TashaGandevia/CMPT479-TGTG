const util = require("util");
const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

const baseOptions = (extra = {}) => ({
	mode: "none",
	context: __dirname,
	entry: "./does-not-matter.js",
	...extra
});

describe("webpack create (via webpack())", () => {
	afterEach(() => {
		jest.restoreAllMocks();
		jest.resetModules();
		jest.dontMock("../schemas/WebpackOptions.check");
	});

	it("returns a Compiler for a single options object", () => {
		const compiler = webpack(baseOptions());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler).not.toBeInstanceOf(MultiCompiler);
	});

	it("returns a MultiCompiler for an array of options", () => {
		const compiler = webpack([baseOptions(), baseOptions()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
	});

	it("throws a validation error for invalid options without callback", () => {
		expect(() => webpack({ entry: 123 })).toThrow();
	});

	it("throws a validation error for invalid options inside an array", () => {
		expect(() => webpack([baseOptions(), { entry: 123 }])).toThrow();
	});

	it("passes validation error to callback and returns null", done => {
		const result = webpack({ entry: 123 }, err => {
			expect(err).toBeInstanceOf(Error);
			done();
		});
		expect(result).toBeNull();
	});

	it("does not warn about watch when watch is not set", () => {
		const spy = jest.spyOn(util, "deprecate").mockImplementation(() => jest.fn());
		webpack(baseOptions());
		const codes = spy.mock.calls.map(c => c[2]);
		expect(codes).not.toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("emits deprecation when watch is set without callback (single)", () => {
		const spy = jest.spyOn(util, "deprecate").mockImplementation(() => jest.fn());
		const compiler = webpack(baseOptions({ watch: true }));
		expect(compiler).toBeInstanceOf(Compiler);
		const codes = spy.mock.calls.map(c => c[2]);
		expect(codes).toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("emits deprecation when any config in array has watch set without callback", () => {
		const spy = jest.spyOn(util, "deprecate").mockImplementation(() => jest.fn());
		const compiler = webpack([baseOptions(), baseOptions({ watch: true })]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		const codes = spy.mock.calls.map(c => c[2]);
		expect(codes).toContain("DEP_WEBPACK_WATCH_WITHOUT_CALLBACK");
	});

	it("calls compiler.watch with watchOptions when watch is true (single)", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(
			baseOptions({ watch: true, watchOptions: { aggregateTimeout: 42 } }),
			cb
		);
		expect(compiler).toBeInstanceOf(Compiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual({ aggregateTimeout: 42 });
		expect(watchSpy.mock.calls[0][1]).toBe(cb);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("defaults watchOptions to an empty object (single)", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		webpack(baseOptions({ watch: true }), jest.fn());
		expect(watchSpy.mock.calls[0][0]).toEqual({});
	});

	it("calls compiler.run when watch is not set (single)", () => {
		const watchSpy = jest
			.spyOn(Compiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation(() => {});
		const compiler = webpack(baseOptions(), jest.fn());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
	});

	it("calls MultiCompiler.watch with array of watchOptions when any watch is set", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(() => {});
		const cb = jest.fn();
		const compiler = webpack(
			[
				baseOptions({ watchOptions: { aggregateTimeout: 5 } }),
				baseOptions({ watch: true })
			],
			cb
		);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(watchSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy.mock.calls[0][0]).toEqual([{ aggregateTimeout: 5 }, {}]);
		expect(watchSpy.mock.calls[0][1]).toBe(cb);
		expect(runSpy).not.toHaveBeenCalled();
	});

	it("calls MultiCompiler.run when no config in array has watch", () => {
		const watchSpy = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockImplementation(() => {});
		const runSpy = jest
			.spyOn(MultiCompiler.prototype, "run")
			.mockImplementation(() => {});
		webpack([baseOptions(), baseOptions()], jest.fn());
		expect(runSpy).toHaveBeenCalledTimes(1);
		expect(watchSpy).not.toHaveBeenCalled();
	});

	it("emits a deprecation when precompiled schema check fails but real schema passes", () => {
		jest.resetModules();
		jest.doMock("../schemas/WebpackOptions.check", () => jest.fn(() => false));
		const spy = jest.spyOn(util, "deprecate").mockImplementation(() => jest.fn());
		const freshWebpack = require("../lib/webpack");
		const compiler = freshWebpack(baseOptions());
		expect(compiler).toBeDefined();
		const codes = spy.mock.calls.map(c => c[2]);
		expect(codes).toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
	});

	it("does not emit the pre-compiled schema deprecation for valid options", () => {
		const spy = jest.spyOn(util, "deprecate").mockImplementation(() => jest.fn());
		webpack(baseOptions());
		const codes = spy.mock.calls.map(c => c[2]);
		expect(codes).not.toContain("DEP_WEBPACK_PRE_COMPILED_SCHEMA_INVALID");
	});
});
