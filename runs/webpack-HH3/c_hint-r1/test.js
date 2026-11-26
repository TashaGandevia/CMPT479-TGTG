const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/hash/Hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let exportsList;

	const makeExports = () => ({
		init: jest.fn(),
		update: jest.fn(),
		final: jest.fn(),
		memory: { buffer: new ArrayBuffer(65536) }
	});

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		exportsList = [];
		WebAssembly.Instance = jest.fn(function FakeInstance() {
			const exp = makeExports();
			exportsList.push(exp);
			this.exports = exp;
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
		expect(WebAssembly.Instance.mock.calls[0][0]).toBe(wasmModule);
		expect(exportsList[0].init).toHaveBeenCalledTimes(1);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.exports).toBe(exportsList[0]);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("reuses and resets an instance from the pool", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 64, 32);
		first.buffered = 17;
		pool.push(first);
		expect(exportsList[0].init).toHaveBeenCalledTimes(1);

		const second = create(wasmModule, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		expect(exportsList[0].init).toHaveBeenCalledTimes(2);
	});

	it("pops the last instance of the pool when several are available", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 32);
		const b = create(wasmModule, pool, 64, 32);
		expect(a).not.toBe(b);
		pool.push(a, b);

		const result = create(wasmModule, pool, 64, 32);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});

	it("creates a new instance again once the pool is exhausted", () => {
		const wasmModule = {};
		const pool = [];
		const a = create(wasmModule, pool, 64, 32);
		pool.push(a);

		const b = create(wasmModule, pool, 64, 32);
		const c = create(wasmModule, pool, 64, 32);

		expect(b).toBe(a);
		expect(c).not.toBe(a);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});
});
