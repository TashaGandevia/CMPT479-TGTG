const create = require("../lib/util/hash/wasm-hash");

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
		WebAssembly.Instance = jest.fn(function Instance() {
			const exports = makeExports();
			instances.push(exports);
			return { exports };
		});
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(WebAssembly.Instance).toHaveBeenCalledWith(wasmModule);
		expect(hash).toBeDefined();
		expect(instances).toHaveLength(1);
		expect(instances[0].init).toHaveBeenCalledTimes(1);
	});

	it("stores constructor parameters on the created hash", () => {
		const pool = [];
		const hash = create({}, pool, 128, 16);

		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(128);
		expect(hash.digestSize).toBe(16);
		expect(hash.buffered).toBe(0);
		expect(hash.exports).toBe(instances[0]);
	});

	it("does not modify the pool when creating a new instance", () => {
		const pool = [];
		create({}, pool, 64, 32);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool instead of creating a new one", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		pool.push(first);

		const second = create({}, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
	});

	it("resets a pooled instance when reusing it", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		first.buffered = 42;
		pool.push(first);
		instances[0].init.mockClear();

		const reused = create({}, pool, 64, 32);

		expect(reused.buffered).toBe(0);
		expect(instances[0].init).toHaveBeenCalledTimes(1);
	});

	it("takes the last instance from the pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);
		pool.push(a, b);

		expect(create({}, pool, 64, 32)).toBe(b);
		expect(pool).toEqual([a]);
		expect(create({}, pool, 64, 32)).toBe(a);
		expect(pool).toHaveLength(0);
	});

	it("creates a new instance once the pool has been drained", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		pool.push(a);

		create({}, pool, 64, 32);
		const c = create({}, pool, 64, 32);

		expect(c).not.toBe(a);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("creates distinct instances for successive calls with an empty pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);

		expect(a).not.toBe(b);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});
});
