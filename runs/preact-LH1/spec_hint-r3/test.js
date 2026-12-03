import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function createFakeDom() {
	return {
		onclick: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
}

function getProxy(dom, index = 0) {
	return dom.addEventListener.mock.calls[index][1];
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy listener and invokes the handler with the event', () => {
		const dom = createFakeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const proxy = getProxy(dom);
		const e = { type: 'click' };
		const result = proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('sets a numeric _dispatched marker on the event on first dispatch', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('gives increasing _dispatched values to different events', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});

	it('returns undefined and does nothing when the element has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const other = {};
		const e = { type: 'click' };
		const result = proxy.call(other, e);

		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('passes the event through options.event when it is defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);

		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('passes the raw event when options.event is not defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(handler.mock.calls[0][0]).toBe(e);
	});

	it('skips handlers attached after the event started dispatching (bubbling to new element)', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, undefined, undefined);
		const childProxy = getProxy(child);

		const e = { type: 'click' };
		childProxy.call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Handler attached on parent after the event began dispatching
		const parentHandler = vi.fn();
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);
		const parentProxy = getProxy(parent);

		const result = parentProxy.call(parent, e);
		expect(result).toBeUndefined();
		expect(parentHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event started dispatching when bubbling', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn(() => 42);
		setProperty(child, 'onClick', childHandler, undefined, undefined);
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		const result = getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
		expect(result).toBe(42);
	});

	it('uses the capture proxy and a separate listener key for Capture events', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const captureHandler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		setProperty(dom, 'onClickCapture', captureHandler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[1][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);

		const bubbleProxy = getProxy(dom, 0);
		const captureProxy = getProxy(dom, 1);
		expect(bubbleProxy).not.toBe(captureProxy);

		const e1 = { type: 'click' };
		bubbleProxy.call(dom, e1);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(captureHandler).not.toHaveBeenCalled();

		const e2 = { type: 'click' };
		captureProxy.call(dom, e2);
		expect(captureHandler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it('shares the same proxy function across different elements', () => {
		const a = createFakeDom();
		const b = createFakeDom();
		setProperty(a, 'onClick', vi.fn(), undefined, undefined);
		setProperty(b, 'onClick', vi.fn(), undefined, undefined);
		expect(getProxy(a)).toBe(getProxy(b));
	});

	it('invokes the latest handler after the prop is updated', () => {
		const dom = createFakeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, undefined, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		// Only one listener registered, handler swapped via _listeners
		expect(dom.addEventListener).toHaveBeenCalledTimes(1);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledWith(e);
	});

	it('dispatches to the handler matching the event type', () => {
		const dom = createFakeDom();
		dom.onmouseover = null;
		const clickHandler = vi.fn();
		const overHandler = vi.fn();
		setProperty(dom, 'onClick', clickHandler, undefined, undefined);
		setProperty(dom, 'onMouseOver', overHandler, undefined, undefined);

		const e = { type: 'mouseover' };
		getProxy(dom, 1).call(dom, e);
		expect(overHandler).toHaveBeenCalledTimes(1);
		expect(clickHandler).not.toHaveBeenCalled();
	});
});
