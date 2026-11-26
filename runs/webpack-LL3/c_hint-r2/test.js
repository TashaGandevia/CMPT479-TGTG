const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when there are no items", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit on first run", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
		expect(callback).not.toHaveBeenCalled();
	});

	it("pops items from the end of the queue (LIFO)", () => {
		const order = [];
		const processor = jest.fn((item, push, cb) => {
			order.push(item);
		});
		processAsyncTree([1, 2, 3], 2, processor, jest.fn());
		expect(order).toEqual([3, 2]);
	});

	it("passes push and a callback function to processor", () => {
		const processor = jest.fn();
		processAsyncTree([1], 1, processor, jest.fn());
		expect(processor).toHaveBeenCalledTimes(1);
		const args = processor.mock.calls[0];
		expect(args[0]).toBe(1);
		expect(typeof args[1]).toBe("function");
		expect(typeof args[2]).toBe("function");
	});

	it("calls callback synchronously when processors complete synchronously... only after nextTick scheduling", done => {
		const callback = jest.fn(err => {
			expect(err).toBeUndefined();
			expect(processed.sort()).toEqual([1, 2, 3]);
			done();
		});
		const processed = [];
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				processed.push(item);
				cb();
			},
			callback
		);
		// not all processed synchronously with concurrency 1
		expect(callback).not.toHaveBeenCalled();
	});

	it("processes remaining items after processors finish (via nextTick)", done => {
		const processed = [];
		processAsyncTree(
			[1, 2, 3, 4],
			2,
			(item, push, cb) => {
				processed.push(item);
				setImmediate(() => cb());
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed).toHaveLength(4);
				done();
			}
		);
		expect(processed).toHaveLength(2);
	});

	it("never exceeds the concurrency limit", done => {
		let running = 0;
		let max = 0;
		processAsyncTree(
			[1, 2, 3, 4, 5, 6, 7],
			3,
			(item, push, cb) => {
				running++;
				max = Math.max(max, running);
				setImmediate(() => {
					running--;
					cb();
				});
			},
			err => {
				expect(err).toBeUndefined();
				expect(max).toBe(3);
				done();
			}
		);
	});

	it("processes items pushed by the processor", done => {
		const processed = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				processed.push(item);
				if (item < 4) push(item + 1);
				cb();
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed.sort()).toEqual([1, 2, 3, 4]);
				done();
			}
		);
	});

	it("processes items pushed asynchronously", done => {
		const processed = [];
		processAsyncTree(
			["a"],
			1,
			(item, push, cb) => {
				processed.push(item);
				setImmediate(() => {
					if (item === "a") {
						push("b");
						push("c");
					}
					cb();
				});
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed.sort()).toEqual(["a", "b", "c"]);
				done();
			}
		);
	});

	it("calls callback with error and only once when processor fails", done => {
		const error = new Error("fail");
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			3,
			(item, push, cb) => {
				if (item === 3) cb(error);
				else setImmediate(() => cb(new Error("later")));
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 20);
	});

	it("does not process more items after an error", done => {
		const processor = jest.fn((item, push, cb) => {
			cb(new Error("boom"));
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setTimeout(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		}, 20);
	});

	it("does not call callback until all in-flight processors complete", done => {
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
			process.nextTick(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		}, 10);
	});

	it("calls callback exactly once on success", done => {
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			2,
			(item, push, cb) => {
				process.nextTick(cb);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		}, 20);
	});
});
