const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	const mockInstance = () => {
		const exports = {
			init: jest.fn(),
			update: jest.fn(),
			final: jest.fn(),
			memory: { buffer: new ArrayBuffer(65536) }
		};
		WebAssembly.Instance = jest.fn(() => ({ exports }));
		return exports;
	};

	it("reuses an instance from the pool, resetting it and removing it from the pool", () => {
		const old = { reset: jest.fn() };
		const other = { reset: jest.fn() };
		const pool = [other, old];
		const wasmModule = {};
		const result = create(wasmModule, pool, 64, 16);
		expect(result).toBe(old);
		expect(old.reset).toHaveBeenCalledTimes(1);
		expect(other.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([other]);
	});

	it("does not construct a new WebAssembly instance when the pool is non-empty", () => {
		mockInstance();
		const old = { reset: jest.fn() };
		create({}, [old], 64, 16);
		expect(WebAssembly.Instance).not.toHaveBeenCalled();
	});

	it("creates a new WasmHash from a new WebAssembly instance when the pool is empty", () => {
		const exports = mockInstance();
		const pool = [];
		const wasmModule = { fake: true };
		const result = create(wasmModule, pool, 128, 32);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(WebAssembly.Instance.mock.calls[0][0]).toBe(wasmModule);
		expect(exports.init).toHaveBeenCalledTimes(1);
		expect(result.exports).toBe(exports);
		expect(result.chunkSize).toBe(128);
		expect(result.digestSize).toBe(32);
		expect(result.instancePool).toBe(pool);
		expect(result.buffered).toBe(0);
		expect(typeof result.update).toBe("function");
		expect(typeof result.digest).toBe("function");
		expect(typeof result.reset).toBe("function");
		expect(pool).toHaveLength(0);
	});

	it("returns distinct instances on consecutive calls with an empty pool", () => {
		mockInstance();
		const pool = [];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);
		expect(a).not.toBe(b);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("reset on a created instance re-initializes the wasm exports", () => {
		const exports = mockInstance();
		const result = create({}, [], 64, 16);
		result.buffered = 10;
		result.reset();
		expect(result.buffered).toBe(0);
		expect(exports.init).toHaveBeenCalledTimes(2);
	});

	it("propagates errors thrown while instantiating", () => {
		WebAssembly.Instance = jest.fn(() => {
			throw new Error("boom");
		});
		expect(() => create({}, [], 64, 16)).toThrow("boom");
	});
});
