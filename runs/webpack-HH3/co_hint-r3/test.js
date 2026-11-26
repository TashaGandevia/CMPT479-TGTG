const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let createdInstances;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		createdInstances = [];
		WebAssembly.Instance = jest.fn(function Instance(module) {
			this.module = module;
			this.exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			createdInstances.push(this);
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
		expect(createdInstances[0].module).toBe(wasmModule);
		expect(createdInstances[0].exports.init).toHaveBeenCalledTimes(1);
		expect(hash).toBeDefined();
		expect(hash.exports).toBe(createdInstances[0].exports);
	});

	it("passes pool, chunkSize and digestSize to the new hash", () => {
		const pool = [];
		const hash = create({}, pool, 128, 16);

		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(128);
		expect(hash.digestSize).toBe(16);
		expect(hash.buffered).toBe(0);
	});

	it("does not remove anything from the pool when creating a new instance", () => {
		const pool = [];
		create({}, pool, 64, 32);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		first.buffered = 7;
		pool.push(first);

		const initCallsBefore = first.exports.init.mock.calls.length;
		const second = create({}, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		expect(first.exports.init.mock.calls.length).toBe(initCallsBefore + 1);
	});

	it("pops the last instance from the pool when several are present", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);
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

		expect(create({}, pool, 64, 32)).toBe(a);
		const c = create({}, pool, 64, 32);

		expect(c).not.toBe(a);
		expect(WebAssembly.Instance).toHaveBeenCalledTimes(2);
	});
});
