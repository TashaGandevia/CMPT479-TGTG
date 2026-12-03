const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/hash/../Hash");

const createFakeExports = () => ({
	init: jest.fn(),
	update: jest.fn(),
	final: jest.fn(),
	memory: { buffer: new ArrayBuffer(65536) }
});

describe("wasm-hash create", () => {
	let instanceSpy;
	let createdExports;

	beforeEach(() => {
		createdExports = [];
		instanceSpy = jest
			.spyOn(WebAssembly, "Instance")
			.mockImplementation(function FakeInstance() {
				const exports = createFakeExports();
				createdExports.push(exports);
				return { exports };
			});
	});

	afterEach(() => {
		instanceSpy.mockRestore();
	});

	it("creates a new WasmHash when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const result = create(wasmModule, pool, 64, 32);

		expect(instanceSpy).toHaveBeenCalledTimes(1);
		expect(instanceSpy.mock.calls[0][0]).toBe(wasmModule);
		expect(result).toBeInstanceOf(Hash);
		expect(result.instancePool).toBe(pool);
		expect(result.chunkSize).toBe(64);
		expect(result.digestSize).toBe(32);
		expect(result.buffered).toBe(0);
		expect(result.exports).toBe(createdExports[0]);
		expect(createdExports[0].init).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
	});

	it("reuses and resets an instance from the pool", () => {
		const wasmModule = {};
		const pooled = create(wasmModule, [], 64, 32);
		pooled.buffered = 10;
		const initCallsBefore = pooled.exports.init.mock.calls.length;
		instanceSpy.mockClear();

		const pool = [pooled];
		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(pooled);
		expect(instanceSpy).not.toHaveBeenCalled();
		expect(pool).toHaveLength(0);
		expect(result.buffered).toBe(0);
		expect(result.exports.init).toHaveBeenCalledTimes(initCallsBefore + 1);
	});

	it("pops the last instance from the pool only", () => {
		const wasmModule = {};
		const a = create(wasmModule, [], 64, 32);
		const b = create(wasmModule, [], 64, 32);
		instanceSpy.mockClear();

		const pool = [a, b];
		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(instanceSpy).not.toHaveBeenCalled();
	});

	it("creates a new instance again once the pool has been drained", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 64, 32);
		pool.push(first);

		const second = create(wasmModule, pool, 64, 32);
		expect(second).toBe(first);
		expect(instanceSpy).toHaveBeenCalledTimes(1);

		const third = create(wasmModule, pool, 64, 32);
		expect(third).not.toBe(first);
		expect(instanceSpy).toHaveBeenCalledTimes(2);
	});

	it("does not apply new chunkSize/digestSize to a reused instance", () => {
		const wasmModule = {};
		const pooled = create(wasmModule, [], 64, 32);
		const result = create(wasmModule, [pooled], 128, 16);

		expect(result).toBe(pooled);
		expect(result.chunkSize).toBe(64);
		expect(result.digestSize).toBe(32);
	});
});
