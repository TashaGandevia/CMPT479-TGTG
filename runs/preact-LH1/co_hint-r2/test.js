import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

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

	it('registers a proxy that calls the handler with the event', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const proxy = getProxy(dom);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('marks the event with a numeric _dispatched timestamp', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);
		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('increments the clock for each new event', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);
		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBe(e1._dispatched + 1);
	});

	it('returns the return value of the handler', () => {
		const dom = createFakeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);
		expect(proxy.call(dom, { type: 'click' })).toBe('result');
	});

	it('passes the event through options.event when defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const other = {};
		const e = { type: 'click' };
		expect(proxy.call(other, e)).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('skips handlers attached after the event started dispatching (bubbling to new element)', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, null, undefined);
		const e = { type: 'click' };
		getProxy(child).call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Attached while the event is "in flight"
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		const result = getProxy(parent).call(parent, e);

		expect(result).toBeUndefined();
		expect(parentHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event started dispatching when bubbling', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, null, undefined);
		setProperty(parent, 'onClick', parentHandler, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledWith(e);
	});

	it('uses separate listeners for capture and non-capture handlers', () => {
		const dom = createFakeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, null, undefined);
		setProperty(dom, 'onClickCapture', capture, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);

		const normalProxy = getProxy(dom, 0);
		const captureProxy = getProxy(dom, 1);
		expect(normalProxy).not.toBe(captureProxy);

		normalProxy.call(dom, { type: 'click' });
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).not.toHaveBeenCalled();

		captureProxy.call(dom, { type: 'click' });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).toHaveBeenCalledTimes(1);
	});

	it('invokes the latest handler after an update without re-adding the listener', () => {
		const dom = createFakeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, null, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledWith(e);
	});

	it('a replaced handler inherits the _attached time so in-flight events still reach it', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const parentFirst = vi.fn();
		const parentSecond = vi.fn();

		setProperty(child, 'onClick', vi.fn(), null, undefined);
		setProperty(parent, 'onClick', parentFirst, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);

		// Update (not a new attach) during dispatch
		setProperty(parent, 'onClick', parentSecond, parentFirst, undefined);
		expect(parentSecond._attached).toBe(parentFirst._attached);

		getProxy(parent).call(parent, e);
		expect(parentSecond).toHaveBeenCalledWith(e);
	});
});
