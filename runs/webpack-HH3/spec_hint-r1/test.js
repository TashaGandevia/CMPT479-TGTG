const create = require("../lib/util/hash/wasm-hash");

describe("wasm-hash create", () => {
	let originalInstance;
	let instanceMock;
	let exportsList;

	const makeExports = () => {
		const exp = {
			init: jest.fn(),
			update: jest.fn(),
			final: jest.fn(),
			memory: { buffer: new ArrayBuffer(65536) }
		};
		exportsList.push(exp);
		return exp;
	};

	beforeEach(() => {
		exportsList = [];
		originalInstance = WebAssembly.Instance;
		instanceMock = jest.fn(function FakeInstance() {
			return { exports: makeExports() };
		});
		WebAssembly.Instance = instanceMock;
	});

	afterEach(() => {
		WebAssembly.Instance = originalInstance;
	});

	it("creates a new instance when the pool is empty", () => {
		const wasmModule = {};
		const pool = [];
		const result = create(wasmModule, pool, 128, 32);

		expect(instanceMock).toHaveBeenCalledTimes(1);
		expect(instanceMock.mock.calls[0][0]).toBe(wasmModule);
		expect(exportsList).toHaveLength(1);
		expect(exportsList[0].init).toHaveBeenCalledTimes(1);
		expect(result.exports).toBe(exportsList[0]);
		expect(result.instancesPool).toBe(pool);
		expect(result.chunkSize).toBe(128);
		expect(result.digestSize).toBe(32);
		expect(pool).toHaveLength(0);
	});

	it("reuses an instance from the pool and resets it", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 128, 32);
		expect(instanceMock).toHaveBeenCalledTimes(1);

		first.buffered = 5;
		pool.push(first);

		const second = create(wasmModule, pool, 128, 32);

		expect(second).toBe(first);
		expect(instanceMock).toHaveBeenCalledTimes(1);
		expect(pool).toHaveLength(0);
		expect(second.buffered).toBe(0);
		// init called once on construction and once on reset
		expect(exportsList[0].init).toHaveBeenCalledTimes(2);
	});

	it("pops the last instance of the pool", () => {
		const wasmModule = {};
		const a = create(wasmModule, [], 128, 32);
		const b = create(wasmModule, [], 128, 32);
		const pool = [a, b];
		instanceMock.mockClear();

		const result = create(wasmModule, pool, 128, 32);

		expect(result).toBe(b);
		expect(pool).toEqual([a]);
		expect(instanceMock).not.toHaveBeenCalled();
	});

	it("creates a new instance once the pool has been drained", () => {
		const wasmModule = {};
		const pool = [];
		const first = create(wasmModule, pool, 64, 16);
		pool.push(first);

		const reused = create(wasmModule, pool, 64, 16);
		const fresh = create(wasmModule, pool, 64, 16);

		expect(reused).toBe(first);
		expect(fresh).not.toBe(first);
		expect(instanceMock).toHaveBeenCalledTimes(2);
	});

	it("does not call the WebAssembly constructor when reusing", () => {
		const pool = [];
		const inst = create({}, pool, 128, 32);
		pool.push(inst);
		instanceMock.mockClear();

		create({}, pool, 128, 32);

		expect(instanceMock).not.toHaveBeenCalled();
	});
});
