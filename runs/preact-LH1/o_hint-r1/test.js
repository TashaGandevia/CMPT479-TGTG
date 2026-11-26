import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function createDom() {
	return {
		onclick: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
}

function attach(dom, name, handler, oldValue) {
	setProperty(dom, name, handler, oldValue, undefined);
	const calls = dom.addEventListener.mock.calls;
	return calls.length ? calls[calls.length - 1][1] : undefined;
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy function that calls the handler with the event', () => {
		const dom = createDom();
		const handler = vi.fn();
		const proxy = attach(dom, 'onClick', handler);

		expect(typeof proxy).toBe('function');
		expect(dom.addEventListener).toHaveBeenCalledWith(
			'click',
			proxy,
			false
		);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('returns the return value of the handler', () => {
		const dom = createDom();
		const handler = vi.fn(() => 'result');
		const proxy = attach(dom, 'onClick', handler);
		expect(proxy.call(dom, { type: 'click' })).toBe('result');
	});

	it('marks the event with a numeric _dispatched timestamp when absent', () => {
		const dom = createDom();
		const proxy = attach(dom, 'onClick', vi.fn());
		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('increments the dispatch clock for each new event', () => {
		const dom = createDom();
		const proxy = attach(dom, 'onClick', vi.fn());
		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBe(e1._dispatched + 1);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = createDom();
		const proxy = attach(dom, 'onClick', vi.fn());
		const e = { type: 'click' };
		expect(proxy.call({}, e)).toBeUndefined();
		expect(e._dispatched).toBeUndefined();
	});

	it('passes the event through options.event when defined', () => {
		const dom = createDom();
		const handler = vi.fn();
		const transformed = { transformed: true };
		options.event = vi.fn(() => transformed);
		const proxy = attach(dom, 'onClick', handler);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(transformed);
	});

	it('skips handlers attached after the event began dispatching', () => {
		const parent = createDom();
		const child = createDom();
		const childHandler = vi.fn();
		const childProxy = attach(child, 'onClick', childHandler);

		const e = { type: 'click' };
		// Event is first dispatched on parent (clock stamped on event)
		const parentProxy = attach(parent, 'onClick', vi.fn());
		parentProxy.call(parent, e);
		const stamp = e._dispatched;

		// Handler attached later (during "patching") must not fire for this event
		const lateDom = createDom();
		const lateHandler = vi.fn();
		const lateProxy = attach(lateDom, 'onClick', lateHandler);
		expect(lateHandler._attached).toBeGreaterThan(stamp);

		const result = lateProxy.call(lateDom, e);
		expect(result).toBeUndefined();
		expect(lateHandler).not.toHaveBeenCalled();
		// silence unused
		expect(childProxy).toBeTypeOf('function');
	});

	it('calls handlers that were attached before the event was first dispatched', () => {
		const dom = createDom();
		const handler = vi.fn();
		const proxy = attach(dom, 'onClick', handler);

		// Event already stamped with a later time than the handler's attach time
		const e = { type: 'click', _dispatched: handler._attached + 100 };
		proxy.call(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
	});

	it('uses the new handler after an update while keeping the original attach time', () => {
		const dom = createDom();
		const first = vi.fn();
		const second = vi.fn();
		const proxy = attach(dom, 'onClick', first);
		setProperty(dom, 'onClick', second, first, undefined);

		// no second addEventListener call for updates
		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(second._attached).toBe(first._attached);

		proxy.call(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('uses a separate proxy and handler for capture listeners', () => {
		const dom = createDom();
		const bubbleHandler = vi.fn();
		const captureHandler = vi.fn();
		const bubbleProxy = attach(dom, 'onClick', bubbleHandler);
		const captureProxy = attach(dom, 'onClickCapture', captureHandler);

		expect(dom.addEventListener).toHaveBeenLastCalledWith(
			'click',
			captureProxy,
			true
		);
		expect(captureProxy).not.toBe(bubbleProxy);

		captureProxy.call(dom, { type: 'click' });
		expect(captureHandler).toHaveBeenCalledTimes(1);
		expect(bubbleHandler).not.toHaveBeenCalled();

		bubbleProxy.call(dom, { type: 'click' });
		expect(bubbleHandler).toHaveBeenCalledTimes(1);
		expect(captureHandler).toHaveBeenCalledTimes(1);
	});

	it('dispatches to the handler matching the event type', () => {
		const dom = createDom();
		dom.onmousedown = null;
		const clickHandler = vi.fn();
		const downHandler = vi.fn();
		const clickProxy = attach(dom, 'onClick', clickHandler);
		const downProxy = attach(dom, 'onMouseDown', downHandler);

		downProxy.call(dom, { type: 'mousedown' });
		expect(downHandler).toHaveBeenCalledTimes(1);
		expect(clickHandler).not.toHaveBeenCalled();

		clickProxy.call(dom, { type: 'click' });
		expect(clickHandler).toHaveBeenCalledTimes(1);
	});

	it('removes the listener when the handler is unset', () => {
		const dom = createDom();
		const handler = vi.fn();
		const proxy = attach(dom, 'onClick', handler);
		setProperty(dom, 'onClick', null, handler, undefined);
		expect(dom.removeEventListener).toHaveBeenCalledWith(
			'click',
			proxy,
			false
		);
	});
});
