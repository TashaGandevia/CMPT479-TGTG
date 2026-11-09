import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import options from '../src/options';
import { enqueueRender, resetRenderCount } from '../src/component';
import { COMPONENT_DIRTY } from '../src/constants';

// Fake component. enqueueRender only touches _bits. During a flush, preact
// reads _parentDom once per queued component; it's null, so nothing renders,
// and the getter lets the team count how many times the component was flushed.
function fakeComponent() {
	const c = { _bits: 0, _vnode: { _depth: 0, _dom: null }, flushed: 0 };
	Object.defineProperty(c, '_parentDom', {
		get() {
			c.flushed++;
			return null;
		}
	});
	return c;
}

const isDirty = (c) => (c._bits & COMPONENT_DIRTY) !== 0;

let debounce;
// Runs the most recently scheduled flush.
const flush = () => debounce.mock.calls.at(-1)[0]();

beforeEach(() => {
	// A fresh spy per test, so every test controls when the flush runs.
	debounce = vi.fn();
	options.debounceRendering = debounce;
});

afterEach(() => {
	// enqueueRender keeps its queue and counters in module state, so the team
	// drains every scheduled flush and resets the counter after each test.
	for (const [cb] of debounce.mock.calls) cb();
	resetRenderCount();
	vi.restoreAllMocks();
});

describe('enqueueRender', () => {
	it('marks a clean component dirty and schedules a flush', () => {
		const c = fakeComponent();
		enqueueRender(c);
		expect(isDirty(c)).toBe(true);
		expect(debounce).toHaveBeenCalledTimes(1);
		expect(debounce).toHaveBeenCalledWith(expect.any(Function));
	});

	it('queues a component only once while it is dirty', () => {
		const c = fakeComponent();
		enqueueRender(c);
		enqueueRender(c);
		flush();
		expect(c.flushed).toBe(1);
	});

	it('queues more components without scheduling a second flush', () => {
		const a = fakeComponent();
		const b = fakeComponent();
		enqueueRender(a);
		enqueueRender(b);
		expect(debounce).toHaveBeenCalledTimes(1);
		expect(isDirty(b)).toBe(true);
		flush();
		expect(a.flushed).toBe(1);
		expect(b.flushed).toBe(1);
	});

	it('schedules again once the previous flush has run', () => {
		const a = fakeComponent();
		enqueueRender(a);
		flush();
		const b = fakeComponent();
		enqueueRender(b);
		expect(debounce).toHaveBeenCalledTimes(2);
	});

	it('reschedules through the new debounce when debounceRendering changes', () => {
		const a = fakeComponent();
		enqueueRender(a);
		const second = vi.fn();
		options.debounceRendering = second;
		// a is already dirty, so only the changed debounce triggers this.
		enqueueRender(a);
		expect(second).toHaveBeenCalledTimes(1);
		expect(second).toHaveBeenCalledWith(expect.any(Function));
		expect(debounce).toHaveBeenCalledTimes(1);
	});

	it('falls back to queueMicrotask when debounceRendering is not set', async () => {
		const microtask = vi.spyOn(globalThis, 'queueMicrotask');
		options.debounceRendering = undefined;
		const c = fakeComponent();
		enqueueRender(c);
		expect(microtask).toHaveBeenCalledWith(expect.any(Function));
		expect(debounce).not.toHaveBeenCalled();
		// Let the real microtask run the flush.
		await Promise.resolve();
		expect(c.flushed).toBe(1);
	});
});
