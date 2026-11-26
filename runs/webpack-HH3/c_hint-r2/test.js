const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let instances;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		instances = [];
		WebAssembly.Instance = function FakeInstance(module) {
			this.module = module;
			this.exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			instances.push(this);
		};
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new WasmHash when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(instances).toHaveLength(1);
		expect(instances[0].module).toBe(wasmModule);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(hash.exports).toBe(instances[0].exports);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("exposes update and digest methods on the created hash", () => {
		const hash = create({}, [], 64, 32);
		expect(typeof hash.update).toBe("function");
		expect(typeof hash.digest).toBe("function");
		expect(typeof hash.reset).toBe("function");
	});

	it("reuses an instance from the pool and resets it", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];
		const result = create({}, pool, 64, 32);

		expect(result).toBe(pooled);
		expect(pooled.reset).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(instances).toHaveLength(0);
	});

	it("pops only the last instance from the pool", () => {
		const first = { reset: jest.fn() };
		const second = { reset: jest.fn() };
		const pool = [first, second];
		const result = create({}, pool, 64, 32);

		expect(result).toBe(second);
		expect(second.reset).toHaveBeenCalledTimes(1);
		expect(first.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([first]);
	});

	it("resets a real WasmHash taken from the pool (buffered cleared, init called)", () => {
		const pool = [];
		const hash = create({}, pool, 64, 32);
		hash.buffered = 10;
		hash.exports.init.mockClear();
		pool.push(hash);

		const reused = create({}, pool, 64, 32);
		expect(reused).toBe(hash);
		expect(reused.buffered).toBe(0);
		expect(hash.exports.init).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(instances).toHaveLength(1);
	});

	it("creates a fresh instance again once the pool has been drained", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		pool.push(first);
		const second = create({}, pool, 64, 32);
		const third = create({}, pool, 64, 32);

		expect(second).toBe(first);
		expect(third).not.toBe(first);
		expect(instances).toHaveLength(2);
	});
});
