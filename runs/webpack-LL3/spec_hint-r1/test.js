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

	it("calls callback once after all items are processed synchronously", (done) => {
		const processed = [];
		const callback = jest.fn((err) => {
			expect(err).toBeUndefined();
			expect(processed.sort()).toEqual([1, 2, 3]);
			done();
		});
		processAsyncTree(
			[1, 2, 3],
			2,
			(item, push, cb) => {
				processed.push(item);
				cb();
			},
			callback
		);
	});

	it("schedules further processing on next tick after a processor completes", (done) => {
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			cb();
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
		// only one was processed synchronously
		expect(processor).toHaveBeenCalledTimes(1);
		expect(callback).not.toHaveBeenCalled();
		setImmediate(() => {
			expect(processor).toHaveBeenCalledTimes(3);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});

	it("processes items pushed by the processor", (done) => {
		const seen = [];
		const callback = jest.fn(() => {
			expect(seen).toEqual([1, 2, 3]);
			done();
		});
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				seen.push(item);
				if (item < 3) push(item + 1);
				cb();
			},
			callback
		);
	});

	it("does not call callback while processing is still pending", (done) => {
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
			setImmediate(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
	});

	it("calls callback with error and only once when processor fails", (done) => {
		const error = new Error("fail");
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		processAsyncTree([1, 2, 3], 3, processor, callback);
		setImmediate(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		});
	});

	it("does not process further items after an error (finished)", (done) => {
		const error = new Error("fail");
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setImmediate(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});

	it("handles asynchronous processors with concurrency", (done) => {
		let active = 0;
		let maxActive = 0;
		const callback = jest.fn(() => {
			expect(maxActive).toBe(2);
			expect(active).toBe(0);
			done();
		});
		processAsyncTree(
			[1, 2, 3, 4, 5],
			2,
			(item, push, cb) => {
				active++;
				maxActive = Math.max(maxActive, active);
				setTimeout(() => {
					active--;
					cb();
				}, 5);
			},
			callback
		);
	});
});
