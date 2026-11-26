import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function createFakeDom() {
	const listeners = [];
	return {
		onclick: null,
		listeners,
		addEventListener: vi.fn(function (type, handler, capture) {
			listeners.push({ type, handler, capture });
		}),
		removeEventListener: vi.fn(),
	};
}

function getProxy(dom, index = 0) {
	return dom.addEventListener.mock.calls[index][1];
}

describe('createEventProxy (via setProperty)', () => {
	let originalEvent;

	beforeEach(() => {
		originalEvent = options.event;
		options.event = undefined;
	});

	afterEach(() => {
		options.event = originalEvent;
	});

	it('registers a proxy listener and calls the handler with the event', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');

		const proxy = getProxy(dom);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('returns the handler return value', () => {
		const dom = createFakeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, undefined, undefined);

		const result = getProxy(dom).call(dom, { type: 'click' });
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched timestamp on first dispatch', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('increments the timestamp for each new event', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBe(e1._dispatched + 1);
	});

	it('passes the event through options.event when defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);
		setProperty(dom, 'onClick', handler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('does nothing when the element has no _listeners', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		const result = proxy.call({}, e);
		expect(result).toBeUndefined();
		expect(e._dispatched).toBeUndefined();
	});

	it('calls handlers on both elements when both were attached before dispatch', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, undefined, undefined);
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('skips handlers attached after the event started dispatching', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Parent handler gets attached while the event is "in flight"
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);
		const result = getProxy(parent).call(parent, e);

		expect(result).toBeUndefined();
		expect(parentHandler).not.toHaveBeenCalled();
	});

	it('updating a handler keeps the original attach time and does not re-add a listener', () => {
		const dom = createFakeDom();
		const h1 = vi.fn();
		const h2 = vi.fn();
		setProperty(dom, 'onClick', h1, undefined, undefined);

		// advance the clock
		const proxy = getProxy(dom);
		proxy.call(dom, { type: 'click' });
		proxy.call(dom, { type: 'click' });

		setProperty(dom, 'onClick', h2, h1, undefined);
		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(h2._attached).toBe(h1._attached);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(h2).toHaveBeenCalledWith(e);
		expect(h1).toHaveBeenCalledTimes(2);
	});

	it('uses separate handlers for capture and non-capture listeners', () => {
		const dom = createFakeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, undefined, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);
		expect(dom.addEventListener.mock.calls[1][0]).toBe('click');

		const normalProxy = getProxy(dom, 0);
		const captureProxy = getProxy(dom, 1);
		expect(normalProxy).not.toBe(captureProxy);

		const e1 = { type: 'click' };
		captureProxy.call(dom, e1);
		expect(capture).toHaveBeenCalledWith(e1);
		expect(normal).not.toHaveBeenCalled();

		const e2 = { type: 'click' };
		normalProxy.call(dom, e2);
		expect(normal).toHaveBeenCalledWith(e2);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('removes the listener when the handler is unset', () => {
		const dom = createFakeDom();
		const h = vi.fn();
		setProperty(dom, 'onClick', h, undefined, undefined);
		setProperty(dom, 'onClick', null, h, undefined);

		expect(dom.removeEventListener).toHaveBeenCalledTimes(1);
		expect(dom.removeEventListener.mock.calls[0][0]).toBe('click');
	});
});
