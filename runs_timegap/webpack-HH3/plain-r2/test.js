"use strict";

const create = require("../lib/util/hash/wasm-hash");
const Hash = require("../lib/util/hash/../Hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let createdExports;
	let InstanceMock;

	const makeExports = () => ({
		init: jest.fn(),
		update: jest.fn(),
		final: jest.fn(),
		memory: { buffer: new ArrayBuffer(65536) }
	});

	beforeEach(() => {
		originalInstance = WebAssembly.Instance;
		createdExports = [];
		InstanceMock = jest.fn(function Instance() {
			const exports = makeExports();
			createdExports.push(exports);
			return { exports };
		});
		WebAssembly.Instance = InstanceMock;
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new hash instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const hash = create(wasmModule, pool, 64, 32);

		expect(InstanceMock).toHaveBeenCalledTimes(1);
		expect(InstanceMock.mock.calls[0][0]).toBe(wasmModule);
		expect(createdExports[0].init).toHaveBeenCalledTimes(1);
		expect(hash).toBeInstanceOf(Hash);
		expect(hash.instancesPool).toBe(pool);
		expect(hash.chunkSize).toBe(64);
		expect(hash.digestSize).toBe(32);
		expect(hash.buffered).toBe(0);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const pool = [];
		const first = create({}, pool, 64, 32);
		first.buffered = 10;
		pool.push(first);

		const second = create({}, pool, 64, 32);

		expect(second).toBe(first);
		expect(pool).toHaveLength(0);
		expect(InstanceMock).toHaveBeenCalledTimes(1);
		expect(second.buffered).toBe(0);
		// init once at construction and once at reset
		expect(createdExports[0].init).toHaveBeenCalledTimes(2);
	});

	it("takes the last instance of the pool", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		const b = create({}, pool, 64, 32);
		pool.push(a, b);

		const result = create({}, pool, 64, 32);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(InstanceMock).toHaveBeenCalledTimes(2);
	});

	it("creates a fresh instance once the pool has been drained", () => {
		const pool = [];
		const a = create({}, pool, 64, 32);
		pool.push(a);

		const reused = create({}, pool, 64, 32);
		const fresh = create({}, pool, 64, 32);

		expect(reused).toBe(a);
		expect(fresh).not.toBe(a);
		expect(InstanceMock).toHaveBeenCalledTimes(2);
	});

	it("returns the instance to the pool when digest is called", () => {
		const pool = [];
		const hash = create({}, pool, 64, 32);

		const result = hash.digest("hex");

		expect(typeof result).toBe("string");
		expect(createdExports[0].final).toHaveBeenCalledWith(0);
		expect(pool).toEqual([hash]);

		const again = create({}, pool, 64, 32);
		expect(again).toBe(hash);
		expect(pool).toHaveLength(0);
	});
});
