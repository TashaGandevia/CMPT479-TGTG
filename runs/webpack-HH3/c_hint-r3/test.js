const create = require("../lib/util/hash/wasm-hash.js");
const Hash = require("../lib/util/Hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let exportsList;
	let MockInstance;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		exportsList = [];
		MockInstance = jest.fn(function MockInstanceImpl() {
			const exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			exportsList.push(exports);
			return { exports };
		});
		WebAssembly.Instance = MockInstance;
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new WasmHash when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 16);

		expect(MockInstance).toHaveBeenCalledTimes(1);
		expect(MockInstance.mock.calls[0][0]).toBe(wasmModule);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(16);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.buffered).toBe(0);
		expect(exportsList[0].init).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
	});

	it("creates distinct instances on consecutive calls with an empty pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);
		expect(a).not.toBe(b);
		expect(MockInstance).toHaveBeenCalledTimes(2);
	});

	it("reuses and resets an instance from the pool", () => {
		const pool = [];
		const first = create({}, pool, 64, 16);
		first.buffered = 7;
		pool.push(first);

		const second = create({}, pool, 64, 16);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(MockInstance).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		// init called once on construction and once on reset
		expect(exportsList[0].init).toHaveBeenCalledTimes(2);
	});

	it("pops the last element of the pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);
		pool.push(a, b);

		const result = create({}, pool, 64, 16);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(MockInstance).toHaveBeenCalledTimes(2);
	});

	it("does not create a new WebAssembly instance when pool has entries", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		pool.push(a);
		MockInstance.mockClear();

		create({}, pool, 64, 16);

		expect(MockInstance).not.toHaveBeenCalled();
	});
});
