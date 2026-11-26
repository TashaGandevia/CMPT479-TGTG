const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately for empty items", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit, popping from the end", () => {
		const callback = jest.fn();
		const seen = [];
		const processor = jest.fn((item) => {
			seen.push(item);
		});
		processAsyncTree([1, 2, 3, 4], 2, processor, callback);
		expect(seen).toEqual([4, 3]);
		expect(callback).not.toHaveBeenCalled();
	});

	it("calls callback once all items are processed synchronously", (done) => {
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

	it("processes pushed items and finishes after them", (done) => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			if (item === 1) {
				push(10);
				push(11);
			}
			setImmediate(() => cb());
		};
		processAsyncTree(
			[1],
			2,
			processor,
			(err) => {
				expect(err).toBeUndefined();
				expect(seen.sort((a, b) => a - b)).toEqual([1, 10, 11]);
				done();
			}
		);
	});

	it("never exceeds the concurrency limit", (done) => {
		let running = 0;
		let max = 0;
		const processor = (item, push, cb) => {
			running++;
			max = Math.max(max, running);
			setImmediate(() => {
				running--;
				cb();
			});
		};
		processAsyncTree([1, 2, 3, 4, 5, 6, 7], 3, processor, (err) => {
			expect(err).toBeUndefined();
			expect(max).toBe(3);
			done();
		});
	});

	it("passes error to callback and does not call it again", (done) => {
		const error = new Error("fail");
		const processor = (item, push, cb) => {
			if (item === 2) {
				cb(error);
			} else {
				setImmediate(() => cb());
			}
		};
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 3, processor, callback);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 20);
	});

	it("stops processing further items after an error", (done) => {
		const error = new Error("boom");
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setTimeout(() => {
			expect(processor).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			done();
		}, 20);
	});

	it("does not finish while an item is still in progress", (done) => {
		let finishItem;
		const callback = jest.fn();
		const processor = (item, push, cb) => {
			finishItem = cb;
		};
		processAsyncTree([1], 1, processor, callback);
		setTimeout(() => {
			expect(callback).not.toHaveBeenCalled();
			finishItem();
			setTimeout(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			}, 10);
		}, 10);
	});

	it("handles items pushed asynchronously after queue drained", (done) => {
		const seen = [];
		const processor = (item, push, cb) => {
			seen.push(item);
			if (item === "a") {
				setImmediate(() => {
					push("b");
					cb();
				});
			} else {
				cb();
			}
		};
		processAsyncTree(["a"], 1, processor, (err) => {
			expect(err).toBeUndefined();
			expect(seen).toEqual(["a", "b"]);
			done();
		});
	});
});
