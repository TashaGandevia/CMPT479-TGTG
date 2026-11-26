const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/Hash");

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
		WebAssembly.Instance = jest.fn(function Instance(mod) {
			this.module = mod;
			this.exports = makeExports();
			instances.push(this);
		});
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new WasmHash when the pool is empty", () => {
		const wasmModule = { name: "mod" };
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(WebAssembly.Instance.mock.calls[0][0]).toBe(wasmModule);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.buffered).toBe(0);
		expect(hash.exports).toBe(instances[0].exports);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);

		first.buffered = 10;
		pool.push(first);

		const second = create({}, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(second.buffered).toBe(0);
		expect(first.exports.init).toHaveBeenCalledTimes(2);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
	});

	it("pops the last element of the pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);
		expect(a).not.toBe(b);
		pool.push(a, b);

		const result = create({}, pool, 64, 32);
		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("creates a new instance once the pool has been drained", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		pool.push(a);

		const reused = create({}, pool, 64, 32);
		const fresh = create({}, pool, 64, 32);

		expect(reused).toBe(a);
		expect(fresh).not.toBe(a);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});
});
