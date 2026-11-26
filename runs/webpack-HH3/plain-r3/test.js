const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/hash/../Hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let instances;

	const makeExports = () => ({
		init: jest.fn(),
		update: jest.fn(),
		final: jest.fn(),
		memory: { buffer: new ArrayBuffer(65536) }
	});

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		instances = [];
		WebAssembly.Instance = jest.fn(function FakeInstance(module) {
			const inst = { module, exports: makeExports() };
			instances.push(inst);
			return inst;
		});
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 32, 16);

		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(WebAssembly.Instance.mock.calls[0][0]).toBe(wasmModule);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.chunkSize).toBe(32);
		expect(hash.digestSize).toBe(16);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.buffered).toBe(0);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
	});

	it("reuses and resets an instance from a non-empty pool", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 32, 16);
		first.buffered = 7;
		pool.push(first);

		const initCallsBefore = instances[0].exports.init.mock.calls.length;
		const second = create(wasmModule, pool, 32, 16);

		expect(second).toBe(first);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		expect(instances[0].exports.init.mock.calls.length).toBe(
			initCallsBefore + 1
		);
		expect(pool).toHaveLength(0);
	});

	it("takes the most recently pushed instance from the pool", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 32, 16);
		const b = create(wasmModule, pool, 32, 16);
		expect(a).not.toBe(b);
		pool.push(a, b);

		expect(create(wasmModule, pool, 32, 16)).toBe(b);
		expect(pool).toEqual([a]);
		expect(create(wasmModule, pool, 32, 16)).toBe(a);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("creates a fresh instance again once the pool has been drained", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 32, 16);
		pool.push(a);
		create(wasmModule, pool, 32, 16);
		const c = create(wasmModule, pool, 32, 16);

		expect(c).not.toBe(a);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("does not use chunkSize/digestSize of the call when reusing a pooled instance", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 32, 16);
		pool.push(a);
		const b = create(wasmModule, pool, 64, 32);

		expect(b).toBe(a);
		expect(b.chunkSize).toBe(32);
		expect(b.digestSize).toBe(16);
	});
});
