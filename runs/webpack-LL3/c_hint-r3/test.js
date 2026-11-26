const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when items is empty", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to concurrency, popping from the end", () => {
		const callback = jest.fn();
		const seen = [];
		const processor = jest.fn((item) => {
			seen.push(item);
		});
		processAsyncTree([1, 2, 3, 4], 2, processor, callback);
		expect(seen).toEqual([4, 3]);
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback once after all items are processed (sync completion)", (done) => {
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
			if (item === 1) {
				push(2);
				push(3);
			}
			cb();
		};
		processAsyncTree([1], 2, processor, (err) => {
			expect(err).toBeUndefined();
			expect(seen.sort()).toEqual([1, 2, 3]);
			done();
		});
	});

	it("does not exceed concurrency with async processors", (done) => {
		let running = 0;
		let maxRunning = 0;
		const processed = [];
		const processor = (item, push, cb) => {
			running++;
			maxRunning = Math.max(maxRunning, running);
			setTimeout(() => {
				running--;
				processed.push(item);
				cb();
			}, 5);
		};
		processAsyncTree([1, 2, 3, 4, 5, 6], 2, processor, (err) => {
			expect(err).toBeUndefined();
			expect(maxRunning).toBe(2);
			expect(processed.sort()).toEqual([1, 2, 3, 4, 5, 6]);
			done();
		});
	});

	it("does not call callback while items are still processing", (done) => {
		const callback = jest.fn();
		const processor = (item, push, cb) => {
			setTimeout(() => {
				expect(callback).not.toHaveBeenCalled();
				cb();
			}, 5);
		};
		processAsyncTree([1, 2], 2, processor, (err) => {
			callback(err);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback with error and stops processing further items", (done) => {
		const error = new Error("fail");
		const processed = [];
		const processor = (item, push, cb) => {
			processed.push(item);
			cb(error);
		};
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(error);
		setImmediate(() => {
			expect(processed).toEqual([3]);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
	});

	it("only reports the first error with concurrent processors", (done) => {
		const callback = jest.fn();
		const processor = (item, push, cb) => {
			cb(new Error("err" + item));
		};
		processAsyncTree([1, 2, 3], 3, processor, callback);
		setImmediate(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0].message).toBe("err3");
			done();
		});
	});

	it("handles deep trees via push with concurrency 1", (done) => {
		const order = [];
		const processor = (item, push, cb) => {
			order.push(item);
			if (item < 5) push(item + 1);
			process.nextTick(cb);
		};
		processAsyncTree([1], 1, processor, (err) => {
			expect(err).toBeUndefined();
			expect(order).toEqual([1, 2, 3, 4, 5]);
			done();
		});
	});
});
