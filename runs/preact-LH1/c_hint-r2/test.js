import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

function createFakeDom() {
	return {
		onclick: null, // makes "onClick" resolve to the lowercase "click" event name
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
}

function getProxy(dom, index = 0) {
	return dom.addEventListener.mock.calls[index][1];
}

describe('createEventProxy (via setProperty)', () => {
	const originalEvent = options.event;

	afterEach(() => {
		options.event = originalEvent;
	});

	it('registers a proxy listener and calls the handler with the event and dom as this', () => {
		const dom = createFakeDom();
		let thisValue;
		const handler = vi.fn(function () {
			thisValue = this;
			return 'result';
		});
		setProperty(dom, 'onClick', handler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const proxy = getProxy(dom);
		const e = { type: 'click' };
		const result = proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(thisValue).toBe(dom);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('increments the clock for each new event', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBe(e1._dispatched + 1);
	});

	it('does not overwrite _dispatched when the event was already dispatched', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		const first = e._dispatched;
		proxy.call(dom, e);
		expect(e._dispatched).toBe(first);
		expect(handler).toHaveBeenCalledTimes(2);
	});

	it('passes the result of options.event to the handler', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const persisted = { custom: true };
		options.event = vi.fn(() => persisted);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(persisted);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		delete dom._listeners;
		const e = { type: 'click' };
		expect(proxy.call(dom, e)).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('ignores the event on elements whose handler was attached after the event was dispatched', () => {
		const parent = createFakeDom();
		const child = createFakeDom();
		const parentHandler = vi.fn();
		const lateHandler = vi.fn();

		setProperty(parent, 'onClick', parentHandler, undefined, undefined);
		const parentProxy = getProxy(parent);

		const e = { type: 'click' };
		parentProxy.call(parent, e);
		expect(parentHandler).toHaveBeenCalledTimes(1);

		// Handler attached "during" the dispatch (after the clock has advanced)
		setProperty(child, 'onClick', lateHandler, undefined, undefined);
		const childProxy = getProxy(child);
		const result = childProxy.call(child, e);

		expect(result).toBeUndefined();
		expect(lateHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event was dispatched when it bubbles', () => {
		const parent = createFakeDom();
		const child = createFakeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, undefined, undefined);
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('uses the latest handler when props are updated without re-adding the listener', () => {
		const dom = createFakeDom();
		const oldHandler = vi.fn();
		const newHandler = vi.fn();
		setProperty(dom, 'onClick', oldHandler, undefined, undefined);
		setProperty(dom, 'onClick', newHandler, oldHandler, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		const proxy = getProxy(dom);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(oldHandler).not.toHaveBeenCalled();
		expect(newHandler).toHaveBeenCalledWith(e);
	});

	it('keeps an updated handler callable for an in-flight event (inherits _attached)', () => {
		const parent = createFakeDom();
		const oldHandler = vi.fn();
		const newHandler = vi.fn();
		setProperty(parent, 'onClick', oldHandler, undefined, undefined);
		const proxy = getProxy(parent);

		// Advance the clock with another event
		proxy.call(parent, { type: 'click' });
		proxy.call(parent, { type: 'click' });

		const e = { type: 'click' };
		proxy.call(parent, e);
		// Update the handler after dispatch started; it inherits the old _attached
		setProperty(parent, 'onClick', newHandler, oldHandler, undefined);
		proxy.call(parent, e);
		expect(newHandler).toHaveBeenCalledTimes(1);
	});

	it('uses a separate proxy and listener key for capture handlers', () => {
		const dom = createFakeDom();
		const bubble = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', bubble, undefined, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[1][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);

		const bubbleProxy = getProxy(dom, 0);
		const captureProxy = getProxy(dom, 1);
		expect(bubbleProxy).not.toBe(captureProxy);

		const e1 = { type: 'click' };
		captureProxy.call(dom, e1);
		expect(capture).toHaveBeenCalledWith(e1);
		expect(bubble).not.toHaveBeenCalled();

		const e2 = { type: 'click' };
		bubbleProxy.call(dom, e2);
		expect(bubble).toHaveBeenCalledWith(e2);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('shares the same proxy function between elements for the same capture mode', () => {
		const a = createFakeDom();
		const b = createFakeDom();
		setProperty(a, 'onClick', vi.fn(), undefined, undefined);
		setProperty(b, 'onClick', vi.fn(), undefined, undefined);
		expect(getProxy(a)).toBe(getProxy(b));
	});

	it('dispatches to the handler matching the event type', () => {
		const dom = { onclick: null, onkeydown: null, addEventListener: vi.fn(), removeEventListener: vi.fn() };
		const click = vi.fn();
		const keydown = vi.fn();
		setProperty(dom, 'onClick', click, undefined, undefined);
		setProperty(dom, 'onKeyDown', keydown, undefined, undefined);

		const keyProxy = getProxy(dom, 1);
		const e = { type: 'keydown' };
		keyProxy.call(dom, e);
		expect(keydown).toHaveBeenCalledWith(e);
		expect(click).not.toHaveBeenCalled();
	});
});
