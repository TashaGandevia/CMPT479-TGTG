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
		// queue.pop takes from the end
		expect(processor.mock.calls[0][0]).toBe(4);
		expect(processor.mock.calls[1][0]).toBe(3);
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback once after all items complete synchronously", (done) => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			cb();
		};
		const callback = jest.fn((err) => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3]);
			setImmediate(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
	});

	it("processes items pushed by the processor", (done) => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			if (item < 3) push(item + 1);
			cb();
		};
		processAsyncTree([1], 2, processor, (err) => {
			expect(err).toBeUndefined();
			expect(seen).toEqual([1, 2, 3]);
			done();
		});
	});

	it("does not call callback while items are still processing", (done) => {
		const pending = [];
		const callback = jest.fn();
		const processor = (item, push, cb) => {
			pending.push(cb);
		};
		processAsyncTree([1, 2], 2, processor, callback);
		expect(pending.length).toBe(2);
		process.nextTick(() => {
			expect(callback).not.toHaveBeenCalled();
			pending[0]();
			pending[1]();
			setImmediate(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
	});

	it("starts more items on next tick after one finishes", (done) => {
		const pending = [];
		const processor = jest.fn((item, push, cb) => {
			pending.push(cb);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(processor).toHaveBeenCalledTimes(1);
		pending[0]();
		expect(processor).toHaveBeenCalledTimes(1);
		process.nextTick(() => {
			expect(processor).toHaveBeenCalledTimes(2);
			pending[1]();
			process.nextTick(() => {
				expect(processor).toHaveBeenCalledTimes(3);
				pending[2]();
				process.nextTick(() => {
					expect(callback).toHaveBeenCalledTimes(1);
					done();
				});
			});
		});
	});

	it("stops with error and does not process further", (done) => {
		const err = new Error("fail");
		const processor = jest.fn((item, push, cb) => {
			cb(err);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(err);
		setImmediate(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});

	it("calls callback only once with multiple errors", (done) => {
		const pending = [];
		const callback = jest.fn();
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => pending.push(cb),
			callback
		);
		pending[0](new Error("a"));
		pending[1](new Error("b"));
		setImmediate(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0].message).toBe("a");
			done();
		});
	});

	it("handles asynchronous processors", (done) => {
		const seen = [];
		const processor = (item, push, cb) => {
			setTimeout(() => {
				seen.push(item);
				cb();
			}, 1);
		};
		processAsyncTree([1, 2, 3, 4, 5], 3, processor, (err) => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3, 4, 5]);
			done();
		});
	});
});
