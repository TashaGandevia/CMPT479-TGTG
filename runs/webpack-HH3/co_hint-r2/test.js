const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let instanceSpy;
	let createdExports;

	const makeExports = () => ({
		init: jest.fn(),
		update: jest.fn(),
		final: jest.fn(),
		memory: { buffer: new ArrayBuffer(65536) }
	});

	beforeEach(() => {
		createdExports = [];
		instanceSpy = jest
			.spyOn(WebAssembly, "Instance")
			.mockImplementation(function MockInstance() {
				const exports = makeExports();
				createdExports.push(exports);
				return { exports };
			});
	});

	afterEach(() => {
		instanceSpy.mockRestore();
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(instanceSpy).toHaveBeenCalledTimes(1);
		expect(instanceSpy.mock.calls[0][0]).toBe(wasmModule);
		expect(createdExports).toHaveLength(1);
		expect(createdExports[0].init).toHaveBeenCalledTimes(1);
		expect(hash.exports).toBe(createdExports[0]);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("reuses and resets an instance from the pool", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 64, 32);
		first.buffered = 17;
		pool.push(first);
		instanceSpy.mockClear();
		const initCallsBefore = createdExports[0].init.mock.calls.length;

		const second = create(wasmModule, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(instanceSpy).not.toHaveBeenCalled();
		expect(second.buffered).toBe(0);
		expect(createdExports[0].init).toHaveBeenCalledTimes(initCallsBefore + 1);
	});

	it("pops the last instance from the pool", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 32);
		const b = create(wasmModule, pool, 64, 32);
		pool.push(a, b);

		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
	});

	it("creates separate instances when called repeatedly with an empty pool", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 32);
		const b = create(wasmModule, pool, 64, 32);

		expect(a).not.toBe(b);
		expect(instanceSpy).toHaveBeenCalledTimes(2);
	});

	it("propagates errors thrown while instantiating", () => {
		instanceSpy.mockImplementation(() => {
			throw new Error("boom");
		});
		expect(() => create({}, [], 64, 32)).toThrow("boom");
	});
});
