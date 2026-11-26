import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function makeDom() {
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

	it('registers a proxy function with addEventListener', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		const [type, proxy, capture] = dom.addEventListener.mock.calls[0];
		expect(type).toBe('click');
		expect(typeof proxy).toBe('function');
		expect(proxy).not.toBe(handler);
		expect(capture).toBe(false);
	});

	it('calls the handler with the event and returns its result', () => {
		const dom = makeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		const result = proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('increments the clock for each new event', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBe(e1._dispatched + 1);
	});

	it('passes the event through options.event when defined', () => {
		const dom = makeDom();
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

	it('does nothing and returns undefined if the element has no _listeners', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const result = proxy.call({}, { type: 'click' });
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
	});

	it('calls a handler on a parent that was attached before the event was dispatched', () => {
		const parent = makeDom();
		const child = makeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('ignores bubbling events for handlers attached after the event was dispatched', () => {
		const parent = makeDom();
		const child = makeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);

		// Parent handler is attached while the event is "in flight"
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		const result = getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).not.toHaveBeenCalled();
		expect(result).toBeUndefined();
	});

	it('uses a separate capture proxy and registers with useCapture=true', () => {
		const dom = makeDom();
		const bubble = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', bubble, null, undefined);
		setProperty(dom, 'onClickCapture', capture, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		const [type1, proxy1, cap1] = dom.addEventListener.mock.calls[0];
		const [type2, proxy2, cap2] = dom.addEventListener.mock.calls[1];
		expect(type1).toBe('click');
		expect(type2).toBe('click');
		expect(cap1).toBe(false);
		expect(cap2).toBe(true);
		expect(proxy1).not.toBe(proxy2);

		proxy2.call(dom, { type: 'click' });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(bubble).not.toHaveBeenCalled();

		proxy1.call(dom, { type: 'click' });
		expect(bubble).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('reuses the same proxy and calls the updated handler when the handler changes', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, null, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(second._attached).toBe(first._attached);

		getProxy(dom).call(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('removes the same proxy when the handler is removed', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		setProperty(dom, 'onClick', null, handler, undefined);
		expect(dom.removeEventListener).toHaveBeenCalledTimes(1);
		expect(dom.removeEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.removeEventListener.mock.calls[0][1]).toBe(proxy);
	});
});
