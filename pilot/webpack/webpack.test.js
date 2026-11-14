"use strict";

const webpack = require("../lib/webpack");
const Compiler = require("../lib/Compiler");
const MultiCompiler = require("../lib/MultiCompiler");

// Smallest valid config. run/watch/close are mocked in the callback tests.
const base = () => ({
	mode: "none",
	context: __dirname,
	infrastructureLogging: { level: "none" }
});

// Catches the error thrown by fn so its fields can be checked.
const thrownBy = (fn) => {
	try {
		fn();
	} catch (err) {
		return err;
	}
	return undefined;
};

afterEach(() => {
	jest.restoreAllMocks();
});

describe("webpack() without a callback", () => {
	it("returns a Compiler for a single config", () => {
		const compiler = webpack(base());
		expect(compiler).toBeInstanceOf(Compiler);
		expect(compiler.options.context).toBe(__dirname);
	});

	it("returns a MultiCompiler for an array of configs", () => {
		const compiler = webpack([base(), base()]);
		expect(compiler).toBeInstanceOf(MultiCompiler);
		expect(compiler.compilers).toHaveLength(2);
	});

	it("throws a ValidationError for invalid options", () => {
		const err = thrownBy(() => webpack({ mode: "bogus" }));
		expect(err).toBeDefined();
		expect(err.name).toBe("ValidationError");
	});

	it("returns the compiler without running or watching when watch is set", () => {
		const run = jest.spyOn(Compiler.prototype, "run");
		const watch = jest.spyOn(Compiler.prototype, "watch");
		const compiler = webpack({ ...base(), watch: true });
		expect(compiler).toBeInstanceOf(Compiler);
		expect(run).not.toHaveBeenCalled();
		expect(watch).not.toHaveBeenCalled();
	});
});

describe("webpack() with a callback", () => {
	// Replaces run and close so the callback path finishes instantly.
	const mockRunAndClose = (runArgs, closeErr) => {
		const run = jest
			.spyOn(Compiler.prototype, "run")
			.mockImplementation((cb) => cb(...runArgs));
		const close = jest
			.spyOn(Compiler.prototype, "close")
			.mockImplementation((cb) => cb(closeErr));
		return { run, close };
	};

	it("runs, closes, then calls back with the stats", () => {
		const { run, close } = mockRunAndClose([null, "stats"], null);
		const watch = jest.spyOn(Compiler.prototype, "watch");
		const cb = jest.fn();

		const compiler = webpack(base(), cb);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(run).toHaveBeenCalledTimes(1);
		expect(close).toHaveBeenCalledTimes(1);
		expect(watch).not.toHaveBeenCalled();
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb.mock.calls[0][0]).toBeFalsy();
		expect(cb.mock.calls[0][1]).toBe("stats");
	});

	it("passes a run error to the callback", () => {
		const runErr = new Error("run failed");
		mockRunAndClose([runErr], null);
		const cb = jest.fn();
		webpack(base(), cb);
		expect(cb.mock.calls[0][0]).toBe(runErr);
	});

	it("passes a close error when the run succeeded", () => {
		const closeErr = new Error("close failed");
		mockRunAndClose([null, "stats"], closeErr);
		const cb = jest.fn();
		webpack(base(), cb);
		expect(cb.mock.calls[0][0]).toBe(closeErr);
	});

	it("watches with the given watchOptions instead of running", () => {
		const watch = jest
			.spyOn(Compiler.prototype, "watch")
			.mockReturnValue({});
		const run = jest.spyOn(Compiler.prototype, "run");
		const cb = jest.fn();

		const compiler = webpack(
			{ ...base(), watch: true, watchOptions: { aggregateTimeout: 123 } },
			cb
		);

		expect(compiler).toBeInstanceOf(Compiler);
		expect(watch).toHaveBeenCalledWith({ aggregateTimeout: 123 }, cb);
		expect(run).not.toHaveBeenCalled();
	});

	it("watches with empty options when watchOptions is missing", () => {
		const watch = jest
			.spyOn(Compiler.prototype, "watch")
			.mockReturnValue({});
		const cb = jest.fn();
		webpack({ ...base(), watch: true }, cb);
		expect(watch).toHaveBeenCalledWith({}, cb);
	});

	it("watches all configs of a MultiCompiler if any config sets watch", () => {
		const watch = jest
			.spyOn(MultiCompiler.prototype, "watch")
			.mockReturnValue({});
		const cb = jest.fn();

		webpack(
			[base(), { ...base(), watch: true, watchOptions: { aggregateTimeout: 5 } }],
			cb
		);

		expect(watch).toHaveBeenCalledWith([{}, { aggregateTimeout: 5 }], cb);
	});

	it("returns null and reports invalid options on the next tick", async () => {
		const cb = jest.fn();

		const result = webpack({ mode: "bogus" }, cb);

		expect(result).toBeNull();
		expect(cb).not.toHaveBeenCalled();
		await new Promise((resolve) => process.nextTick(resolve));
		expect(cb).toHaveBeenCalledTimes(1);
		expect(cb.mock.calls[0][0].name).toBe("ValidationError");
	});
});
