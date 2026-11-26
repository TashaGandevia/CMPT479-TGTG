"use strict";

const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/hash");

describe("wasm-hash create", () => {
	const originalInstance = WebAssembly.Instance;
	let instanceMock;
	let createdExports;

	beforeEach(() => {
		createdExports = [];
		instanceMock = jest.fn(function FakeInstance() {
			const exports = {
				init: jest.fn(),
				update: jest.fn(),
				final: jest.fn(),
				memory: { buffer: new ArrayBuffer(65536) }
			};
			createdExports.push(exports);
			return { exports };
		});
		WebAssembly.Instance = instanceMock;
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 16);

		expect(instanceMock).toHaveBeenCalledTimes(1);
		expect(instanceMock.mock.calls[0][0]).toBe(wasmModule);
		expect(createdExports).toHaveLength(1);
		expect(createdExports[0].init).toHaveBeenCalledTimes(1);
		expect(hash).toBeDefined();
		expect(hash.exports).toBe(createdExports[0]);
		expect(pool).toHaveLength(0);
	});

	it("returns an object that is a Hash", () => {
		const hash = create({}, [], 64, 16);
		expect(typeof hash.update).toBe("function");
		expect(typeof hash.digest).toBe("function");
		expect(hash).toBeInstanceOf(Hash);
	});

	it("stores pool, chunkSize and digestSize on the new instance", () => {
		const pool = [];
		const hash = create({}, pool, 128, 32);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(128);
		expect(hash.digestSize).toBe(32);
		expect(hash.buffered).toBe(0);
	});

	it("creates distinct instances on consecutive calls with an empty pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);
		expect(a).not.toBe(b);
		expect(instanceMock).toHaveBeenCalledTimes(2);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pool = [];
		const first = create({}, pool, 64, 16);
		first.buffered = 10;
		pool.push(first);
		const initCalls = createdExports[0].init.mock.calls.length;

		const second = create({}, pool, 64, 16);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(instanceMock).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		expect(createdExports[0].init).toHaveBeenCalledTimes(initCalls + 1);
	});

	it("pops the last instance of the pool (LIFO)", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		const b = create({}, pool, 64, 16);
		pool.push(a, b);

		const result = create({}, pool, 64, 16);
		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(instanceMock).toHaveBeenCalledTimes(2);
	});

	it("does not create a new WebAssembly instance when pool has entries", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		pool.push(a);
		instanceMock.mockClear();

		create({}, pool, 64, 16);
		expect(instanceMock).not.toHaveBeenCalled();
	});

	it("creates a new instance again once the pool has been drained", () => {
		const pool = [];
		const a = create({}, pool, 64, 16);
		pool.push(a);
		const reused = create({}, pool, 64, 16);
		const fresh = create({}, pool, 64, 16);

		expect(reused).toBe(a);
		expect(fresh).not.toBe(a);
		expect(instanceMock).toHaveBeenCalledTimes(2);
	});

	it("returns the instance to the pool on digest so it can be reused", () => {
		const pool = [];
		const hash = create({}, pool, 64, 4);
		hash.digest("hex");
		expect(pool).toContain(hash);

		const again = create({}, pool, 64, 4);
		expect(again).toBe(hash);
		expect(pool).toHaveLength(0);
	});
});
