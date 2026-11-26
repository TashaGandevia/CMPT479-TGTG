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

	it("calls callback once when all items complete synchronously", (done) => {
		const seen = [];
		const callback = jest.fn((err) => {
			try {
				expect(err).toBeUndefined();
				expect(seen.sort()).toEqual([1, 2, 3]);
				expect(callback).toHaveBeenCalledTimes(1);
				done();
			} catch (e) {
				done(e);
			}
		});
		processAsyncTree(
			[1, 2, 3],
			2,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			callback
		);
	});

	it("continues processing remaining items on next tick after completion", (done) => {
		const order = [];
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				order.push(item);
				cb();
			},
			(err) => {
				try {
					expect(err).toBeUndefined();
					expect(order).toEqual([3, 2, 1]);
					done();
				} catch (e) {
					done(e);
				}
			}
		);
		// only first processed synchronously
		expect(order).toEqual([3]);
	});

	it("processes items pushed by the processor", (done) => {
		const order = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				order.push(item);
				if (item < 4) push(item + 1);
				cb();
			},
			(err) => {
				try {
					expect(err).toBeUndefined();
					expect(order).toEqual([1, 2, 3, 4]);
					done();
				} catch (e) {
					done(e);
				}
			}
		);
	});

	it("does not exceed concurrency", (done) => {
		let running = 0;
		let max = 0;
		processAsyncTree(
			[1, 2, 3, 4, 5, 6],
			2,
			(item, push, cb) => {
				running++;
				max = Math.max(max, running);
				setTimeout(() => {
					running--;
					cb();
				}, 1);
			},
			(err) => {
				try {
					expect(err).toBeUndefined();
					expect(max).toBe(2);
					done();
				} catch (e) {
					done(e);
				}
			}
		);
	});

	it("does not call callback while processing is outstanding", (done) => {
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
		process.nextTick(() => {
			expect(callback).not.toHaveBeenCalled();
			finish();
			setTimeout(() => {
				try {
					expect(callback).toHaveBeenCalledTimes(1);
					done();
				} catch (e) {
					done(e);
				}
			}, 5);
		});
	});

	it("calls callback with error and stops further processing", (done) => {
		const error = new Error("fail");
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
		setTimeout(() => {
			try {
				expect(callback).toHaveBeenCalledTimes(1);
				expect(callback).toHaveBeenCalledWith(error);
				expect(processor).toHaveBeenCalledTimes(1);
				done();
			} catch (e) {
				done(e);
			}
		}, 10);
	});

	it("only reports the first error with concurrent failures", (done) => {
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
			try {
				expect(callback).toHaveBeenCalledTimes(1);
				expect(callback.mock.calls[0][0].message).toBe("err2");
				done();
			} catch (e) {
				done(e);
			}
		}, 10);
	});

	it("does not call callback again after error even if other items finish", (done) => {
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
			try {
				expect(callback).toHaveBeenCalledTimes(1);
				expect(callback.mock.calls[0][0]).toBeInstanceOf(Error);
				done();
			} catch (e) {
				done(e);
			}
		}, 10);
	});
});
