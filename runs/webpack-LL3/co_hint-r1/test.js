const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when there are no items", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit on initial run", () => {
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

	it("passes push and a callback to the processor", () => {
		const processor = jest.fn();
		processAsyncTree([1], 1, processor, jest.fn());
		expect(typeof processor.mock.calls[0][1]).toBe("function");
		expect(typeof processor.mock.calls[0][2]).toBe("function");
	});

	it("calls callback once when all items are processed synchronously", done => {
		const callback = jest.fn();
		const seen = [];
		processAsyncTree(
			[1, 2, 3],
			2,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			err => {
				callback(err);
				expect(seen.sort()).toEqual([1, 2, 3]);
				expect(callback).toHaveBeenCalledTimes(1);
				expect(err).toBeUndefined();
				done();
			}
		);
	});

	it("schedules more processing on next tick after a processor completes", done => {
		const processor = jest.fn((item, push, cb) => cb());
		const callback = jest.fn(() => {
			expect(processor).toHaveBeenCalledTimes(3);
			done();
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
		// only first processed synchronously
		expect(processor).toHaveBeenCalledTimes(1);
		expect(callback).not.toHaveBeenCalled();
	});

	it("processes items pushed by the processor", done => {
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

	it("handles asynchronous processors and finishes only when all complete", done => {
		const seen = [];
		processAsyncTree(
			["a", "b", "c"],
			2,
			(item, push, cb) => {
				seen.push(item);
				setTimeout(cb, 5);
			},
			err => {
				expect(err).toBeUndefined();
				expect(seen.sort()).toEqual(["a", "b", "c"]);
				done();
			}
		);
	});

	it("never exceeds the concurrency limit", done => {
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
				}, 2);
			},
			() => {
				expect(max).toBe(3);
				done();
			}
		);
	});

	it("reports an error and stops processing further", done => {
		const err = new Error("fail");
		const processor = jest.fn((item, push, cb) => cb(err));
		const callback = jest.fn();
		processAsyncTree([1, 2, 3], 1, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(err);
		process.nextTick(() => {
			process.nextTick(() => {
				expect(processor).toHaveBeenCalledTimes(1);
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
	});

	it("only calls callback with the first error", done => {
		const callback = jest.fn();
		const e1 = new Error("1");
		const e2 = new Error("2");
		let n = 0;
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				const e = n++ === 0 ? e1 : e2;
				setTimeout(() => cb(e), 1);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(e1);
			done();
		}, 30);
	});

	it("does not run scheduled processQueue after finishing with error", done => {
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			if (item === 2) {
				push(99);
				cb(new Error("x"));
			} else {
				cb();
			}
		});
		processAsyncTree([1, 2], 2, processor, callback);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(processor).not.toHaveBeenCalledWith(99, expect.anything(), expect.anything());
			done();
		}, 20);
	});
});
