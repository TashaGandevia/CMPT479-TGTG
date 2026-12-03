const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalWebAssembly;
	let instances;
	let InstanceMock;

	beforeEach(() => {
		originalWebAssembly = global.WebAssembly;
		instances = [];
		InstanceMock = jest.fn(function Instance() {
			const exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			this.exports = exports;
			instances.push(this);
		});
		global.WebAssembly = { Instance: InstanceMock };
	});

	afterEach(() => {
		global.WebAssembly = originalWebAssembly;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const result = create(wasmModule, pool, 64, 16);

		expect(InstanceMock).toHaveBeenCalledTimes(1);
		expect(InstanceMock.mock.calls[0][0]).toBe(wasmModule);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(result).toBeDefined();
		expect(result.exports).toBe(instances[0].exports);
		expect(result.instancesPool).toBe(pool);
		expect(result.chunkSize).toBe(64);
		expect(result.digestSize).toBe(16);
		expect(result.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("creates distinct instances on repeated calls with an empty pool", () => {
		const pool = [];
		const a = create({}, pool, 32, 8);
		const b = create({}, pool, 32, 8);

		expect(a).not.toBe(b);
		expect(InstanceMock).toHaveBeenCalledTimes(2);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];
		const result = create({}, pool, 64, 16);

		expect(result).toBe(pooled);
		expect(pooled.reset).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(InstanceMock).not.toHaveBeenCalled();
	});

	it("takes the last element of the pool first", () => {
		const first = { reset: jest.fn() };
		const second = { reset: jest.fn() };
		const pool = [first, second];

		const result = create({}, pool, 64, 16);

		expect(result).toBe(second);
		expect(second.reset).toHaveBeenCalledTimes(1);
		expect(first.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([first]);
		expect(InstanceMock).not.toHaveBeenCalled();
	});

	it("resets real pooled instances (buffered back to 0, init called again)", () => {
		const pool = [];
		const hash = create({}, pool, 64, 16);
		hash.buffered = 5;
		pool.push(hash);

		const again = create({}, pool, 64, 16);

		expect(again).toBe(hash);
		expect(again.buffered).toBe(0);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(2);
		expect(InstanceMock).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
	});

	it("drains the pool and then creates new instances", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];

		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);

		expect(a).toBe(pooled);
		expect(b).not.toBe(pooled);
		expect(InstanceMock).toHaveBeenCalledTimes(1);
	});
});
