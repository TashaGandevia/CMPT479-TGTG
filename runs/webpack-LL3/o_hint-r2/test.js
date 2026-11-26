const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately for empty items without calling processor", () => {
		const processor = jest.fn();
		const callback = jest.fn();
		processAsyncTree([], 2, processor, callback);
		expect(processor).not.toHaveBeenCalled();
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
	});

	it("processes items synchronously in LIFO order up to concurrency", () => {
		const seen = [];
		const processor = jest.fn((item, push, cb) => {
			seen.push(item);
			// never complete
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(seen).toEqual([5, 4]);
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback synchronously when all processors complete synchronously", () => {
		const processor = jest.fn((item, push, cb) => {
			cb();
		});
		const callback = jest.fn();
		processAsyncTree([1], 1, processor, callback);
		// processing is decremented synchronously, then processQueue finalizes
		expect(processor).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
	});

	it("processes all items and calls callback once at the end", done => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			setImmediate(() => cb());
		};
		processAsyncTree([1, 2, 3, 4], 2, processor, err => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3, 4]);
			done();
		});
	});

	it("respects the concurrency limit", done => {
		let current = 0;
		let max = 0;
		const processor = (item, push, cb) => {
			current++;
			max = Math.max(max, current);
			setImmediate(() => {
				current--;
				cb();
			});
		};
		processAsyncTree([1, 2, 3, 4, 5, 6, 7], 3, processor, () => {
			expect(max).toBe(3);
			done();
		});
	});

	it("processes items pushed by the processor", done => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			if (item < 3) push(item + 1);
			setImmediate(() => cb());
		};
		const callback = jest.fn(() => {
			expect(seen.sort()).toEqual([1, 2, 3]);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
		processAsyncTree([1], 1, processor, callback);
	});

	it("processes items pushed synchronously during processing", () => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			if (item === 1) push(2);
			cb();
		};
		const callback = jest.fn();
		return new Promise(resolve => {
			processAsyncTree([1], 1, processor, (...args) => {
				callback(...args);
				resolve();
			});
		}).then(() => {
			expect(seen).toEqual([1, 2]);
			expect(callback).toHaveBeenCalledTimes(1);
		});
	});

	it("reports the first error and does not call callback again", done => {
		const error = new Error("fail");
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			setImmediate(() => cb(error));
		});
		processAsyncTree([1, 2], 2, processor, callback);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 30);
	});

	it("does not start further processing after an error", done => {
		const error = new Error("boom");
		const processor = jest.fn((item, push, cb) => {
			setImmediate(() => cb(error));
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setTimeout(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 30);
	});

	it("does not call callback while items are still in flight", done => {
		const callbacks = [];
		const processor = (item, push, cb) => {
			callbacks.push(cb);
		};
		const callback = jest.fn();
		processAsyncTree([1, 2], 2, processor, callback);
		expect(callbacks).toHaveLength(2);
		callbacks[0]();
		setTimeout(() => {
			expect(callback).not.toHaveBeenCalled();
			callbacks[1]();
			setTimeout(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			}, 10);
		}, 10);
	});

	it("starts queued items after a slot frees up", done => {
		const started = [];
		const cbs = [];
		const processor = (item, push, cb) => {
			started.push(item);
			cbs.push(cb);
		};
		processAsyncTree([1, 2, 3], 1, processor, () => {});
		expect(started).toEqual([3]);
		cbs[0]();
		setTimeout(() => {
			expect(started).toEqual([3, 2]);
			done();
		}, 10);
	});
});
