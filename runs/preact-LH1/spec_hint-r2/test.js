import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

/**
 * Minimal fake DOM node that records listeners registered through
 * addEventListener so the registered proxy can be invoked directly.
 */
function makeDom() {
	const registered = [];
	return {
		onclick: null,
		registered,
		addEventListener: vi.fn(function (name, handler, capture) {
			registered.push({ name, handler, capture: !!capture });
		}),
		removeEventListener: vi.fn(),
	};
}

function getProxy(dom, capture = false) {
	const entry = dom.registered.find(r => r.capture === capture);
	return entry.handler;
}

function dispatch(dom, e, capture = false) {
	return getProxy(dom, capture).call(dom, e);
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy that calls the handler with the event and returns its result', () => {
		const dom = makeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.registered[0].name).toBe('click');
		expect(dom.registered[0].capture).toBe(false);

		const e = { type: 'click' };
		const ret = dispatch(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(ret).toBe('result');
	});

	it('returns undefined when the node has no _listeners', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		expect(proxy.call({}, e)).toBeUndefined();
		expect(e._dispatched).toBeUndefined();
	});

	it('marks the event with a numeric _dispatched timestamp on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);

		const e = { type: 'click' };
		dispatch(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('gives later events a larger _dispatched value', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		dispatch(dom, e1);
		dispatch(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});

	it('uses options.event to transform the event passed to the handler', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		const transformed = { custom: true };
		options.event = vi.fn(() => transformed);

		const e = { type: 'click' };
		dispatch(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(transformed);
	});

	it('passes the original event when options.event is not set', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const e = { type: 'click' };
		dispatch(dom, e);
		expect(handler.mock.calls[0][0]).toBe(e);
	});

	it('calls handlers on ancestors attached before the event was dispatched when bubbling', () => {
		const parent = makeDom();
		const child = makeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		dispatch(child, e);
		dispatch(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('skips handlers attached after the event began dispatching (bubbled to newly added handler)', () => {
		const parent = makeDom();
		const child = makeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, null, undefined);
		// Parent needs a registered proxy; attach and then replace with a fresh handler
		const e = { type: 'click' };
		dispatch(child, e); // sets e._dispatched

		// Handler added while the event is "in flight"
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		const ret = dispatch(parent, e);

		expect(ret).toBeUndefined();
		expect(parentHandler).not.toHaveBeenCalled();
		expect(childHandler).toHaveBeenCalledTimes(1);
	});

	it('uses the latest handler after an update and registers the proxy only once', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, null, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);

		dispatch(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('does not skip an updated handler during an in-flight event (inherits _attached)', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, null, undefined);

		const e = { type: 'click' };
		// Mark the event as already dispatched elsewhere
		e._dispatched = 1e9;
		setProperty(dom, 'onClick', second, first, undefined);
		dispatch(dom, e);
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('uses separate proxies and handlers for capture and bubble phases', () => {
		const dom = makeDom();
		const bubble = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', bubble, null, undefined);
		setProperty(dom, 'onClickCapture', capture, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		const bubbleEntry = dom.registered.find(r => !r.capture);
		const captureEntry = dom.registered.find(r => r.capture);
		expect(bubbleEntry.handler).not.toBe(captureEntry.handler);

		dispatch(dom, { type: 'click' }, true);
		expect(capture).toHaveBeenCalledTimes(1);
		expect(bubble).not.toHaveBeenCalled();

		dispatch(dom, { type: 'click' }, false);
		expect(bubble).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('reuses the same proxy function for multiple nodes in the same phase', () => {
		const a = makeDom();
		const b = makeDom();
		setProperty(a, 'onClick', vi.fn(), null, undefined);
		setProperty(b, 'onClick', vi.fn(), null, undefined);
		expect(getProxy(a)).toBe(getProxy(b));
	});

	it('invokes the handler of the node the proxy is called on (this binding)', () => {
		const a = makeDom();
		const b = makeDom();
		const ha = vi.fn();
		const hb = vi.fn();
		setProperty(a, 'onClick', ha, null, undefined);
		setProperty(b, 'onClick', hb, null, undefined);

		getProxy(a).call(b, { type: 'click' });
		expect(hb).toHaveBeenCalledTimes(1);
		expect(ha).not.toHaveBeenCalled();
	});
});
