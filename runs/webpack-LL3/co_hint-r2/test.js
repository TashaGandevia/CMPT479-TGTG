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
		const processor = jest.fn();
		processAsyncTree([1, 2, 3], 2, processor, jest.fn());
		expect(processor.mock.calls[0][0]).toBe(3);
		expect(processor.mock.calls[1][0]).toBe(2);
	});

	it("passes push and a callback function to the processor", () => {
		const processor = jest.fn();
		processAsyncTree([1], 1, processor, jest.fn());
		expect(typeof processor.mock.calls[0][1]).toBe("function");
		expect(typeof processor.mock.calls[0][2]).toBe("function");
	});

	it("calls callback synchronously when all items complete synchronously... after scheduled run", (done) => {
		const seen = [];
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(seen).toEqual([3, 2, 1]);
				done();
			}
		);
	});

	it("processes remaining items on next tick after processors finish", (done) => {
		const processor = jest.fn((item, push, cb) => {
			setImmediate(cb);
		});
		const callback = jest.fn(() => {
			expect(processor).toHaveBeenCalledTimes(5);
			done();
		});
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
	});

	it("never exceeds the concurrency limit", (done) => {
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
			() => {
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
				setImmediate(cb);
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(seen).toEqual([1, 2, 3, 4]);
				done();
			}
		);
	});

	it("handles items pushed synchronously during the first run", (done) => {
		const seen = [];
		processAsyncTree(
			["a"],
			1,
			(item, push, cb) => {
				seen.push(item);
				if (item === "a") push("b");
				cb();
			},
			() => {
				expect(seen).toEqual(["a", "b"]);
				done();
			}
		);
	});

	it("calls callback with the error and stops processing", (done) => {
		const error = new Error("fail");
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(error);
		setImmediate(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});

	it("calls callback only once when multiple processors error", (done) => {
		const callback = jest.fn();
		const cbs = [];
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				cbs.push(cb);
			},
			callback
		);
		cbs[0](new Error("one"));
		cbs[1](new Error("two"));
		setImmediate(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0].message).toBe("one");
			done();
		});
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
		setImmediate(() => {
			expect(callback).not.toHaveBeenCalled();
			finish();
			process.nextTick(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
	});

	it("does not run processors after finishing due to error even if items pushed", (done) => {
		const processor = jest.fn((item, push, cb) => {
			push(99);
			cb(new Error("x"));
		});
		const callback = jest.fn();
		processAsyncTree([1], 1, processor, callback);
		setImmediate(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});
});
