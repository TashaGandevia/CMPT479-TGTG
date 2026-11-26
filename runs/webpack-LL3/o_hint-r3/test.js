const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when items are empty", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit on the first run", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([1, 2, 3, 4, 5], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
		expect(callback).not.toHaveBeenCalled();
	});

	it("takes items from the end of the queue (pop order)", () => {
		const seen = [];
		const processor = jest.fn((item) => {
			seen.push(item);
		});
		processAsyncTree([1, 2, 3], 2, processor, () => {});
		expect(seen).toEqual([3, 2]);
	});

	it("passes push and a callback function to the processor", () => {
		const processor = jest.fn();
		processAsyncTree(["a"], 1, processor, () => {});
		expect(processor).toHaveBeenCalledTimes(1);
		const args = processor.mock.calls[0];
		expect(args[0]).toBe("a");
		expect(typeof args[1]).toBe("function");
		expect(typeof args[2]).toBe("function");
	});

	it("calls callback once when all items are processed synchronously", done => {
		const callback = jest.fn(err => {
			expect(err).toBeUndefined();
			expect(processed.sort()).toEqual([1, 2, 3]);
			setImmediate(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			});
		});
		const processed = [];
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

	it("processes further items after others finish (scheduled via nextTick)", done => {
		const processed = [];
		processAsyncTree(
			[1, 2, 3, 4],
			1,
			(item, push, cb) => {
				processed.push(item);
				cb();
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed).toEqual([4, 3, 2, 1]);
				done();
			}
		);
		// only first item processed synchronously
		expect(processed).toEqual([4]);
	});

	it("never exceeds the concurrency limit", done => {
		let running = 0;
		let max = 0;
		processAsyncTree(
			[1, 2, 3, 4, 5, 6, 7, 8],
			3,
			(item, push, cb) => {
				running++;
				max = Math.max(max, running);
				setTimeout(() => {
					running--;
					cb();
				}, 2);
			},
			err => {
				expect(err).toBeUndefined();
				expect(max).toBe(3);
				done();
			}
		);
	});

	it("handles items pushed by the processor", done => {
		const processed = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				processed.push(item);
				if (item < 5) push(item + 1);
				cb();
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed).toEqual([1, 2, 3, 4, 5]);
				done();
			}
		);
	});

	it("handles items pushed asynchronously", done => {
		const processed = [];
		processAsyncTree(
			["root"],
			2,
			(item, push, cb) => {
				processed.push(item);
				if (item === "root") {
					setTimeout(() => {
						push("child1");
						push("child2");
						cb();
					}, 2);
				} else {
					cb();
				}
			},
			err => {
				expect(err).toBeUndefined();
				expect(processed.sort()).toEqual(["child1", "child2", "root"]);
				done();
			}
		);
	});

	it("does not finish while an item is still processing", done => {
		const callback = jest.fn();
		let finishItem;
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				finishItem = cb;
			},
			callback
		);
		setTimeout(() => {
			expect(callback).not.toHaveBeenCalled();
			finishItem();
			setTimeout(() => {
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			}, 5);
		}, 5);
	});

	it("reports an error through callback and stops processing", done => {
		const error = new Error("fail");
		const processed = [];
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				processed.push(item);
				cb(error);
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback).toHaveBeenCalledWith(error);
			expect(processed).toEqual([3]);
			done();
		}, 10);
	});

	it("only reports the first error when multiple processors fail", done => {
		const callback = jest.fn();
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				cb(new Error("err" + item));
			},
			callback
		);
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0].message).toBe("err2");
			done();
		}, 10);
	});

	it("does not call callback with success after an error", done => {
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
		cbs[0](new Error("boom"));
		cbs[1]();
		setTimeout(() => {
			expect(callback).toHaveBeenCalledTimes(1);
			expect(callback.mock.calls[0][0]).toBeInstanceOf(Error);
			done();
		}, 10);
	});
});
