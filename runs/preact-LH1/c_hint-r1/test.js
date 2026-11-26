import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

/**
 * Minimal fake DOM element that records listeners registered through
 * addEventListener / removeEventListener. `onclick` exists so that
 * setProperty infers the lower-cased "click" event name.
 */
function makeDom() {
	const dom = {
		onclick: null,
		onfocus: null,
		added: [],
		removed: [],
		addEventListener(type, fn, capture) {
			dom.added.push({ type, fn, capture });
		},
		removeEventListener(type, fn, capture) {
			dom.removed.push({ type, fn, capture });
		}
	};
	return dom;
}

function dispatch(dom, event, index = 0) {
	const entry = dom.added[index];
	return entry.fn.call(dom, event);
}

describe('createEventProxy (via setProperty)', () => {
	const originalEvent = options.event;

	afterEach(() => {
		if (originalEvent === undefined) delete options.event;
		else options.event = originalEvent;
	});

	it('registers a proxy listener and calls the handler with the event', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined);

		expect(dom.added).toHaveLength(1);
		expect(dom.added[0].type).toBe('click');
		expect(dom.added[0].capture).toBe(false);
		// The proxy is not the handler itself
		expect(dom.added[0].fn).not.toBe(handler);

		const e = { type: 'click' };
		dispatch(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('returns the handler return value', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', () => 'result', undefined);
		expect(dispatch(dom, { type: 'click' })).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined);
		const e = { type: 'click' };
		dispatch(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('gives different events increasing _dispatched values', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined);
		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		dispatch(dom, e1);
		dispatch(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});

	it('passes the event through options.event when defined', () => {
		const dom = makeDom();
		const handler = vi.fn();
		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);
		setProperty(dom, 'onClick', handler, undefined);

		const e = { type: 'click' };
		dispatch(dom, e);
		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('returns undefined and does nothing when `this` has no _listeners', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined);
		const proxy = dom.added[0].fn;

		const e = { type: 'click' };
		const result = proxy.call({}, e);
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('uses separate proxies and listener keys for capture and non-capture', () => {
		const dom = makeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined);

		expect(dom.added).toHaveLength(2);
		expect(dom.added[0].capture).toBe(false);
		expect(dom.added[1].capture).toBe(true);
		expect(dom.added[0].fn).not.toBe(dom.added[1].fn);
		expect(dom.added[1].type).toBe('click');

		dispatch(dom, { type: 'click' }, 1);
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).not.toHaveBeenCalled();

		dispatch(dom, { type: 'click' }, 0);
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('reuses the same proxy and calls the new handler when the handler is replaced', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, undefined);
		setProperty(dom, 'onClick', second, first);

		expect(dom.added).toHaveLength(1);
		expect(second._attached).toBe(first._attached);

		dispatch(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('skips handlers attached after the event started dispatching (added during the event)', () => {
		const child = makeDom();
		const earlyParent = makeDom();
		const lateParent = makeDom();

		const earlyHandler = vi.fn();
		const lateHandler = vi.fn();

		// Attached before the event is dispatched
		setProperty(earlyParent, 'onClick', earlyHandler, undefined);

		// Child handler attaches a handler on another ancestor while the event is in flight
		const childHandler = vi.fn(() => {
			setProperty(lateParent, 'onClick', lateHandler, undefined);
		});
		setProperty(child, 'onClick', childHandler, undefined);

		const e = { type: 'click' };
		dispatch(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Simulate bubbling to the ancestors
		const lateResult = dispatch(lateParent, e);
		expect(lateResult).toBeUndefined();
		expect(lateHandler).not.toHaveBeenCalled();

		dispatch(earlyParent, e);
		expect(earlyHandler).toHaveBeenCalledTimes(1);
	});

	it('calls handlers on every element for an already dispatched event if they were attached earlier', () => {
		const a = makeDom();
		const b = makeDom();
		const ha = vi.fn();
		const hb = vi.fn();
		setProperty(a, 'onClick', ha, undefined);
		setProperty(b, 'onClick', hb, undefined);

		const e = { type: 'click' };
		dispatch(a, e);
		const dispatched = e._dispatched;
		dispatch(b, e);

		// _dispatched is not overwritten on subsequent elements
		expect(e._dispatched).toBe(dispatched);
		expect(ha).toHaveBeenCalledTimes(1);
		expect(hb).toHaveBeenCalledTimes(1);
	});
});
