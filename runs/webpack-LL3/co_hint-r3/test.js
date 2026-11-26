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
		const callbacks = [];
		const processor = jest.fn((item, push, cb) => {
			callbacks.push(cb);
		});
		processAsyncTree([1, 2, 3, 4], 2, processor, callback);
		expect(processor).toHaveBeenCalledTimes(2);
		expect(callback).not.toHaveBeenCalled();
	});

	it("pops items from the end of the queue (LIFO order)", () => {
		const seen = [];
		const callback = jest.fn();
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			callback
		);
		return new Promise((resolve) => {
			const check = () => {
				if (callback.mock.calls.length > 0) {
					expect(seen).toEqual([3, 2, 1]);
					resolve();
				} else {
					setImmediate(check);
				}
			};
			check();
		});
	});

	it("calls callback once when all items finish synchronously", async () => {
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => cb());
		processAsyncTree([1, 2, 3], 3, processor, callback);
		await new Promise((r) => setImmediate(r));
		expect(processor).toHaveBeenCalledTimes(3);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
	});

	it("calls callback synchronously if processors complete... only after tick", async () => {
		const callback = jest.fn();
		processAsyncTree([1], 1, (item, push, cb) => cb(), callback);
		// processQueue is rescheduled via nextTick
		expect(callback).not.toHaveBeenCalled();
		await new Promise((r) => process.nextTick(r));
		await new Promise((r) => setImmediate(r));
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("processes items pushed by the processor", async () => {
		const callback = jest.fn();
		const seen = [];
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				seen.push(item);
				if (item < 4) push(item + 1);
				cb();
			},
			callback
		);
		await new Promise((r) => setTimeout(r, 10));
		expect(seen).toEqual([1, 2, 3, 4]);
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("does not finish while processing is still pending", async () => {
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
		await new Promise((r) => setTimeout(r, 5));
		expect(callback).not.toHaveBeenCalled();
		pendingCb();
		await new Promise((r) => setTimeout(r, 5));
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("starts queued items after a running one completes", async () => {
		const callback = jest.fn();
		const started = [];
		const cbs = [];
		processAsyncTree(
			[1, 2, 3],
			1,
			(item, push, cb) => {
				started.push(item);
				cbs.push(cb);
			},
			callback
		);
		expect(started).toEqual([3]);
		cbs[0]();
		await new Promise((r) => setTimeout(r, 5));
		expect(started).toEqual([3, 2]);
		cbs[1]();
		await new Promise((r) => setTimeout(r, 5));
		expect(started).toEqual([3, 2, 1]);
		expect(callback).not.toHaveBeenCalled();
		cbs[2]();
		await new Promise((r) => setTimeout(r, 5));
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("calls callback with error and stops processing further", async () => {
		const callback = jest.fn();
		const err = new Error("fail");
		const processor = jest.fn((item, push, cb) => cb(err));
		processAsyncTree([1, 2, 3], 1, processor, callback);
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(err);
		expect(processor).toHaveBeenCalledTimes(1);
	});

	it("does not call callback twice after an error", async () => {
		const callback = jest.fn();
		const err = new Error("fail");
		const cbs = [];
		processAsyncTree(
			[1, 2],
			2,
			(item, push, cb) => {
				cbs.push(cb);
			},
			callback
		);
		cbs[0](err);
		cbs[1]();
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(err);
	});
});
