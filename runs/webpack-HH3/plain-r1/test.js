const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalWebAssembly;
	let createdInstances;

	beforeEach(() => {
		originalWebAssembly = global.WebAssembly;
		createdInstances = [];

		function MockInstance(module) {
			this.module = module;
			this.exports = {
				init: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			createdInstances.push(this);
		}

		global.WebAssembly = { Instance: MockInstance };
	});

	afterEach(() => {
		global.WebAssembly = originalWebAssembly;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = { name: "module" };
		const pool = [];

		const hash = create(wasmModule, pool, 64, 32);

		expect(createdInstances).toHaveLength(1);
		expect(createdInstances[0].module).toBe(wasmModule);
		expect(createdInstances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(hash.exports).toBe(createdInstances[0].exports);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];

		const result = create({}, pool, 64, 32);

		expect(result).toBe(pooled);
		expect(pooled.reset).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(createdInstances).toHaveLength(0);
	});

	it("pops the last instance of the pool", () => {
		const first = { reset: jest.fn() };
		const second = { reset: jest.fn() };
		const pool = [first, second];

		const result = create({}, pool, 64, 32);

		expect(result).toBe(second);
		expect(second.reset).toHaveBeenCalledTimes(1);
		expect(first.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([first]);
		expect(createdInstances).toHaveLength(0);
	});

	it("creates new instances again once the pool is exhausted", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];

		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);

		expect(a).toBe(pooled);
		expect(b).not.toBe(pooled);
		expect(createdInstances).toHaveLength(1);
	});

	it("resets a real WasmHash taken back from the pool", () => {
		const pool = [];
		const hash = create({}, pool, 64, 32);
		const init = createdInstances[0].exports.init;
		expect(init).toHaveBeenCalledTimes(1);

		hash.buffered = 5;
		pool.push(hash);

		const again = create({}, pool, 64, 32);

		expect(again).toBe(hash);
		expect(again.buffered).toBe(0);
		expect(init).toHaveBeenCalledTimes(2);
		expect(pool).toHaveLength(0);
		expect(createdInstances).toHaveLength(1);
	});

	it("creates independent instances for separate calls with an empty pool", () => {
		const pool = [];

		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);

		expect(a).not.toBe(b);
		expect(createdInstances).toHaveLength(2);
		expect(a.exports).not.toBe(b.exports);
	});
});
