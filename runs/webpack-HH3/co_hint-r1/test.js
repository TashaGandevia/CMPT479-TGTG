const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let constructed;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		constructed = [];
		WebAssembly.Instance = function FakeInstance(module) {
			this.module = module;
			this.exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			constructed.push(this);
		};
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 16);

		expect(constructed).toHaveLength(1);
		expect(constructed[0].module).toBe(wasmModule);
		expect(constructed[0].exports.init).toHaveBeenCalledTimes(1);
		expect(hash.exports).toBe(constructed[0].exports);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(16);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 64, 16);
		first.buffered = 10;
		pool.push(first);
		first.exports.init.mockClear();

		const second = create(wasmModule, pool, 128, 32);

		expect(second).toBe(first);
		expect(constructed).toHaveLength(1);
		expect(pool).toHaveLength(0);
		expect(second.buffered).toBe(0);
		expect(second.exports.init).toHaveBeenCalledTimes(1);
		// parameters of the original instance are preserved
		expect(second.chunkSize).toBe(64);
		expect(second.digestSize).toBe(16);
	});

	it("pops the last instance from the pool", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 16);
		const b = create(wasmModule, pool, 64, 16);
		expect(a).not.toBe(b);
		pool.push(a, b);

		expect(create(wasmModule, pool, 64, 16)).toBe(b);
		expect(pool).toEqual([a]);
		expect(create(wasmModule, pool, 64, 16)).toBe(a);
		expect(pool).toHaveLength(0);
		expect(constructed).toHaveLength(2);
	});

	it("creates a new instance again once the pool is exhausted", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 16);
		pool.push(a);

		create(wasmModule, pool, 64, 16);
		const c = create(wasmModule, pool, 64, 16);

		expect(c).not.toBe(a);
		expect(constructed).toHaveLength(2);
	});
});
