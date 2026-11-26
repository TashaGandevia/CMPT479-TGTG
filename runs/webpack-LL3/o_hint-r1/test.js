const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately for empty items without calling processor", () => {
		const processor = jest.fn();
		const callback = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(processor).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
	});

	it("processes items synchronously up to the concurrency limit, popping from the end", () => {
		const seen = [];
		const processor = jest.fn((item) => {
			seen.push(item);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(seen).toEqual([5, 4]);
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback once after all items are processed synchronously", done => {
		const seen = [];
		const callback = jest.fn(err => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3]);
			setImmediate(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
		processAsyncTree(
			[1, 2, 3],
			10,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			callback
		);
	});

	it("finishes synchronously when all items complete synchronously within concurrency", () => {
		const callback = jest.fn();
		processAsyncTree([1, 2], 5, (item, push, cb) => cb(), callback);
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("does not call callback while processing is outstanding", () => {
		const callback = jest.fn();
		let savedCb;
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				savedCb = cb;
			},
			callback
		);
		expect(callback).not.toHaveBeenCalled();
		return new Promise(resolve => {
			process.nextTick(() => {
				expect(callback).not.toHaveBeenCalled();
				savedCb();
				process.nextTick(() => {
					expect(callback).toHaveBeenCalledTimes(1);
					resolve();
				});
			});
		});
	});

	it("never exceeds concurrency", done => {
		let active = 0;
		let max = 0;
		const items = [1, 2, 3, 4, 5, 6, 7, 8];
		processAsyncTree(
			items,
			3,
			(item, push, cb) => {
				active++;
				max = Math.max(max, active);
				setTimeout(() => {
					active--;
					cb();
				}, 1);
			},
			err => {
				expect(err).toBeUndefined();
				expect(max).toBe(3);
				done();
			}
		);
	});

	it("processes items pushed during processing", done => {
		const seen = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				seen.push(item);
				if (item < 4) push(item + 1);
				cb();
			},
			err => {
				expect(err).toBeUndefined();
				expect(seen).toEqual([1, 2, 3, 4]);
				done();
			}
		);
	});

	it("processes pushed items asynchronously with tree-like structure", done => {
		const seen = [];
		const tree = { v: "root", c: [{ v: "a", c: [{ v: "a1", c: [] }] }, { v: "b", c: [] }] };
		processAsyncTree(
			[tree],
			2,
			(node, push, cb) => {
				setTimeout(() => {
					seen.push(node.v);
					for (const c of node.c) push(c);
					cb();
				}, 1);
			},
			err => {
				expect(err).toBeUndefined();
				expect(seen.sort()).toEqual(["a", "a1", "b", "root"]);
				done();
			}
		);
	});

	it("passes error to callback and stops processing further items", () => {
		const error = new Error("fail");
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(error);
		return new Promise(resolve => {
			setImmediate(() => {
				expect(processor).toHaveBeenCalledTimes(1);
				expect(callback).toHaveBeenCalledTimes(1);
				resolve();
			});
		});
	});

	it("calls callback only once with the first error when multiple errors occur", done => {
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			3,
			(item, push, cb) => {
				setTimeout(() => cb(new Error("err" + item)), item);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBeInstanceOf(Error);
			expect(callback.mock.calls[0][0].message).toBe("err3");
			done();
		}, 30);
	});

	it("does not call callback with success after an error finished it", done => {
		const callback = jest.fn();
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				if (item === 2) cb(new Error("x"));
				else setTimeout(() => cb(), 2);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBeInstanceOf(Error);
			done();
		}, 20);
	});

	it("works with concurrency 1, processing serially", done => {
		const order = [];
		let active = 0;
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				active++;
				expect(active).toBe(1);
				order.push(item);
				setTimeout(() => {
					active--;
					cb();
				}, 1);
			},
			err => {
				expect(err).toBeUndefined();
				expect(order).toEqual([3, 2, 1]);
				done();
			}
		);
	});
});
