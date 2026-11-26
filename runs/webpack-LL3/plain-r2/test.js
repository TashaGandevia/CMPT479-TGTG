const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when items is empty", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes all items synchronously started up to concurrency limit", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
		expect(callback).not.toHaveBeenCalled();
	});

	it("pops items from the end of the queue (LIFO)", () => {
		const order = [];
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				order.push(item);
				cb();
			},
			callback
		);
		return new Promise((resolve) => {
			setTimeout(resolve, 20);
		}).then(() => {
			expect(order).toEqual([3, 2, 1]);
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith();
		});
	});

	it("calls callback once all items are done (sync processor)", (done) => {
		const seen = [];
		processAsyncTree(
			["a", "b", "c"],
			2,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(seen.sort()).toEqual(["a", "b", "c"]);
				done();
			}
		);
	});

	it("does not exceed the concurrency limit", (done) => {
		let running = 0;
		let max = 0;
		processAsyncTree(
			[1, 2, 3, 4, 5, 6],
			3,
			(item, push, cb) => {
				running++;
				max = Math.max(max, running);
				setTimeout(() => {
					running--;
					cb();
				}, 5);
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(max).toBe(3);
				done();
			}
		);
	});

	it("processes items pushed by the processor", (done) => {
		const seen = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				seen.push(item);
				if (item < 4) push(item + 1);
				cb();
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(seen).toEqual([1, 2, 3, 4]);
				done();
			}
		);
	});

	it("processes items pushed asynchronously", (done) => {
		const seen = [];
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				seen.push(item);
				setTimeout(() => {
					if (item < 3) push(item + 1);
					cb();
				}, 2);
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(seen).toEqual([1, 2, 3]);
				done();
			}
		);
	});

	it("calls callback with error and only once when processor fails", (done) => {
		const callback = jest.fn();
		const error = new Error("fail");
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				cb(error);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 20);
	});

	it("stops processing further items after an error", (done) => {
		const processor = jest.fn((item, push, cb) => {
			setTimeout(() => cb(new Error("x")), 1);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3, 4], 1, processor, callback);
		setTimeout(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		}, 30);
	});

	it("only reports the first error when several processors fail", (done) => {
		const callback = jest.fn();
		const errors = [new Error("e1"), new Error("e2")];
		let i = 0;
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				const e = errors[i++];
				setTimeout(() => cb(e), 1);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(errors[0]);
			done();
		}, 30);
	});

	it("does not call callback while a processor is still running", (done) => {
		const callback = jest.fn();
		let finish;
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				finish = cb;
			},
			callback
		);
		setTimeout(() => {
			expect(callback).not.toHaveBeenCalled();
			finish();
			setTimeout(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			}, 10);
		}, 10);
	});

	it("works with items given as any iterable", (done) => {
		const seen = [];
		processAsyncTree(
			new Set([1, 2, 3]),
			5,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			() => {
				expect(seen.sort()).toEqual([1, 2, 3]);
				done();
			}
		);
	});
});
