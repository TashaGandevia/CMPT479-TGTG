const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/Hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let instances;
	let wasmModule;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		instances = [];
		wasmModule = { fake: "module" };
		WebAssembly.Instance = jest.fn(function FakeInstance(mod) {
			const exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			this.module = mod;
			this.exports = exports;
			instances.push(this);
		});
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new WasmHash when the pool is empty", () => {
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(WebAssembly.Instance).toHaveBeenCalledWith(wasmModule);
		expect(instances).toHaveLength(1);
		expect(instances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.exports).toBe(instances[0].exports);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.instancePool).toBe(pool);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("returns a distinct new instance on each call when the pool stays empty", () => {
		const pool = [];
		const a = create(wasmModule, pool, 64, 32);
		const b = create(wasmModule, pool, 64, 32);

		expect(a).not.toBe(b);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pool = [];
		const first = create(wasmModule, pool, 64, 32);
		first.buffered = 7;
		pool.push(first);
		const initCalls = first.exports.init.mock.calls.length;

		const second = create(wasmModule, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(first.exports.init.mock.calls.length).toBe(initCalls + 1);
		expect(second.buffered).toBe(0);
	});

	it("calls reset on the pooled instance", () => {
		const reset = jest.fn();
		const fake = { reset };
		const pool = [fake];

		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(fake);
		expect(reset).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).not.toHaveBeenCalled();
	});

	it("pops the last element of the pool", () => {
		const a = { reset: jest.fn() };
		const b = { reset: jest.fn() };
		const pool = [a, b];

		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(b);
		expect(b.reset).toHaveBeenCalledTimes(1);
		expect(a.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([a]);
	});

	it("ignores chunkSize and digestSize of a reused instance", () => {
		const pool = [];
		const first = create(wasmModule, pool, 64, 32);
		pool.push(first);

		const second = create(wasmModule, pool, 128, 16);

		expect(second).toBe(first);
		expect(second.chunkSize).toBe(64);
		expect(second.digestSize).toBe(32);
	});
});
