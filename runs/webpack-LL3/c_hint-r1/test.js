const processAsyncTree = require("../lib/util/processAsyncTree");

describe("processAsyncTree / processQueue", () => {
	it("calls callback immediately when items is empty", () => {
		const callback = jest.fn();
		const processor = jest.fn();
		processAsyncTree([], 3, processor, callback);
		expect(callback).toHaveBeenCalledTimes(1);
		expect(processor).not.toHaveBeenCalled();
	});

	it("processes items synchronously up to the concurrency limit (popping from the end)", () => {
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
		const callback = jest.fn(() => {
			expect(seen.sort()).toEqual([1, 2, 3]);
			expect(callback).toHaveBeenCalledTimes(1);
			done();
		});
		processAsyncTree(
			[1, 2, 3],
			10,
			(item, push, cb) => {
				seen.push(item);
				cb();
			},
			callback
		);
	});

	it("calls callback synchronously if all items complete during the initial processQueue call... or after a tick", async () => {
		const callback = jest.fn();
		processAsyncTree([1], 1, (item, push, cb) => cb(), callback);
		await new Promise((r) => process.nextTick(r));
		await new Promise((r) => process.nextTick(r));
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith();
	});

	it("never exceeds the concurrency limit", async () => {
		let active = 0;
		let maxActive = 0;
		const done = new Promise((resolve) => {
			processAsyncTree(
				[1, 2, 3, 4, 5, 6],
				2,
				(item, push, cb) => {
					active++;
					maxActive = Math.max(maxActive, active);
					setTimeout(() => {
						active--;
						cb();
					}, 5);
				},
				resolve
			);
		});
		await done;
		expect(maxActive).toBe(2);
		expect(active).toBe(0);
	});

	it("processes items pushed by the processor", async () => {
		const seen = [];
		const done = new Promise((resolve) => {
			processAsyncTree(
				[1],
				2,
				(item, push, cb) => {
					seen.push(item);
					if (item < 4) push(item + 1);
					setTimeout(cb, 1);
				},
				resolve
			);
		});
		await done;
		expect(seen).toEqual([1, 2, 3, 4]);
	});

	it("processes pushed items synchronously pushed within processor and finishes", async () => {
		const seen = [];
		const callback = jest.fn();
		await new Promise((resolve) => {
			processAsyncTree(
				["a"],
				1,
				(item, push, cb) => {
					seen.push(item);
					if (item === "a") {
						push("b");
						push("c");
					}
					cb();
				},
				(err) => {
					callback(err);
					resolve();
				}
			);
		});
		expect(seen.sort()).toEqual(["a", "b", "c"]);
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("passes the error to the callback and stops processing", async () => {
		const error = new Error("boom");
		const callback = jest.fn();
		const processor = jest.fn((item, push, cb) => {
			cb(error);
		});
		processAsyncTree([1, 2, 3], 1, processor, callback);
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenCalledWith(error);
		expect(processor).toHaveBeenCalledTimes(1);
	});

	it("calls callback only once when multiple errors occur", async () => {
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
		expect(cbs).toHaveLength(2);
		cbs[0](new Error("one"));
		cbs[1](new Error("two"));
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback.mock.calls[0][0].message).toBe("one");
	});

	it("does not call callback while items are still in progress", async () => {
		const callback = jest.fn();
		let savedCb;
		processAsyncTree(
			[1],
			1,
			(item, push, cb) => {
				savedCb = cb;
			},
			callback
		);
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).not.toHaveBeenCalled();
		savedCb();
		await new Promise((r) => setTimeout(r, 10));
		expect(callback).toHaveBeenCalledTimes(1);
	});

	it("schedules processing of pushed items via process.nextTick when a slot is free", async () => {
		const seen = [];
		let pushFn;
		let cbs = [];
		const callback = jest.fn();
		processAsyncTree(
			[1],
			2,
			(item, push, cb) => {
				seen.push(item);
				pushFn = push;
				cbs.push(cb);
			},
			callback
		);
		expect(seen).toEqual([1]);
		pushFn(2);
		// not processed synchronously
		expect(seen).toEqual([1]);
		await new Promise((r) => process.nextTick(r));
		expect(seen).toEqual([1, 2]);
		cbs.forEach((cb) => cb());
		await new Promise((r) => setTimeout(r, 5));
		expect(callback).toHaveBeenCalledTimes(1);
	});
});
