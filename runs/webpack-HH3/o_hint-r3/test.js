const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let instanceCalls;
	let initMocks;

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		instanceCalls = [];
		initMocks = [];
		WebAssembly.Instance = function FakeInstance(module) {
			instanceCalls.push(module);
			const init = jest.fn();
			initMocks.push(init);
			this.exports = {
				init,
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
		};
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const result = create(wasmModule, pool, 64, 16);

		expect(instanceCalls).toEqual([wasmModule]);
		expect(initMocks).toHaveLength(1);
		expect(initMocks[0]).toHaveBeenCalledTimes(1);
		expect(result).toBeDefined();
		expect(typeof result.update).toBe("function");
		expect(typeof result.digest).toBe("function");
		expect(pool).toHaveLength(0);
	});

	it("passes chunkSize, digestSize and pool to the new WasmHash", () => {
		const pool = [];
		const result = create({}, pool, 128, 32);

		expect(result.chunkSize).toBe(128);
		expect(result.digestSize).toBe(32);
		expect(result.instancesPool).toBe(pool);
		expect(result.buffered).toBe(0);
	});

	it("reuses and resets an instance from the pool", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];
		const result = create({}, pool, 64, 16);

		expect(result).toBe(pooled);
		expect(pooled.reset).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(instanceCalls).toHaveLength(0);
	});

	it("pops the last instance from the pool", () => {
		const first = { reset: jest.fn() };
		const last = { reset: jest.fn() };
		const pool = [first, last];
		const result = create({}, pool, 64, 16);

		expect(result).toBe(last);
		expect(last.reset).toHaveBeenCalledTimes(1);
		expect(first.reset).not.toHaveBeenCalled();
		expect(pool).toEqual([first]);
	});

	it("creates a new instance once the pool is exhausted", () => {
		const pooled = { reset: jest.fn() };
		const pool = [pooled];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);

		expect(a).toBe(pooled);
		expect(b).not.toBe(pooled);
		expect(instanceCalls).toHaveLength(1);
	});

	it("resets a real WasmHash when it is reused from the pool", () => {
		const pool = [];
		const hash = create({}, pool, 64, 16);
		hash.buffered = 10;
		pool.push(hash);

		const again = create({}, pool, 64, 16);
		expect(again).toBe(hash);
		expect(again.buffered).toBe(0);
		expect(initMocks[0]).toHaveBeenCalledTimes(2);
		expect(instanceCalls).toHaveLength(1);
	});
});
