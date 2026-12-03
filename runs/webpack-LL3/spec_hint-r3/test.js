const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when there are no items", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 2, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([1, 2, 3, 4], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
		// items are popped from the end of the queue
		expect(processor.mock.calls[0][0]).toBe(4);
		expect(processor.mock.calls[1][0]).toBe(3);
		expect(callback).not.toHaveBeenCalled();
	});

	it("passes push and a callback function to the processor", () => {
		const processor = jest.fn();
		processAsyncTree([1], 1, processor, jest.fn());
		expect(typeof processor.mock.calls[0][1]).toBe("function");
		expect(typeof processor.mock.calls[0][2]).toBe("function");
	});

	it("calls callback synchronously when all processors finish synchronously", (done) => {
		const seen = [];
		const callback = jest.fn((err) => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3]);
			done();
		});
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			callback
		);
	});

	it("continues processing remaining items after completion via nextTick", (done) => {
		const order = [];
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				order.push(item);
				cb();
			},
			() => {
				expect(order).toEqual([3, 2, 1]);
				done();
			}
		);
	});

	it("processes items pushed by the processor", (done) => {
		const order = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				order.push(item);
				if (item === 1) {
					push(10);
					push(11);
				}
				cb();
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(order.sort((a, b) => a - b)).toEqual([1, 10, 11]);
				done();
			}
		);
	});

	it("does not call callback while processing is still pending", (done) => {
		const callback = jest.fn();
		let pendingCb;
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				pendingCb = cb;
			},
			callback
		);
		expect(callback).not.toHaveBeenCalled();
		process.nextTick(() => {
			expect(callback).not.toHaveBeenCalled();
			pendingCb();
			process.nextTick(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
	});

	it("calls callback with error and only once on error", (done) => {
		const error = new Error("fail");
		const callback = jest.fn();
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				cb(error);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 10);
	});

	it("does not process further items after an error", (done) => {
		const processor = jest.fn((item, push, cb) => {
			cb(new Error("boom"));
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setTimeout(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		}, 10);
	});

	it("respects concurrency with async processors", (done) => {
		let active = 0;
		let maxActive = 0;
		processAsyncTree(
			[1, 2, 3, 4, 5, 6],
			3,
			(item, push, cb) => {
				active++;
				maxActive = Math.max(maxActive, active);
				setTimeout(() => {
					active--;
					cb();
				}, 1);
			},
			(err) => {
				expect(err).toBeUndefined();
				expect(maxActive).toBe(3);
				done();
			}
		);
	});

	it("callback is called only once even if processors complete in different ticks", (done) => {
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			3,
			(item, push, cb) => {
				setTimeout(cb, item);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		}, 30);
	});
});
