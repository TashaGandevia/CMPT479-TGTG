import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

function makeDom() {
	return {
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
}

function getProxy(dom, index = 0) {
	return dom.addEventListener.mock.calls[index][1];
}

describe('createEventProxy (via setProperty event props)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy function as the DOM listener, not the handler itself', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);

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
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		const result = proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('gives different events increasing _dispatched values', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});

	it('passes the result of options.event to the handler when set', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const wrapped = { wrapped: true };
		options.event = vi.fn(() => wrapped);
		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(wrapped);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		const result = proxy.call({}, e);
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('calls handlers on ancestors that were attached before the event was dispatched', () => {
		const parent = makeDom();
		const child = makeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);
		setProperty(child, 'onClick', childHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('skips handlers attached after the event was first dispatched (bubbled to newly added element)', () => {
		const parent = makeDom();
		const child = makeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// The parent handler gets attached while the event is still bubbling
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);
		const result = getProxy(parent).call(parent, e);

		expect(parentHandler).not.toHaveBeenCalled();
		expect(result).toBeUndefined();
	});

	it('uses the updated handler when the prop changes, without re-adding the listener', () => {
		const dom = makeDom();
		const h1 = vi.fn();
		const h2 = vi.fn();
		setProperty(dom, 'onClick', h1, undefined, undefined);
		setProperty(dom, 'onClick', h2, h1, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		getProxy(dom).call(dom, { type: 'click' });
		expect(h1).not.toHaveBeenCalled();
		expect(h2).toHaveBeenCalledTimes(1);
	});

	it('keeps an updated handler eligible when the old one was attached earlier', () => {
		const parent = makeDom();
		const child = makeDom();
		const h1 = vi.fn();
		const h2 = vi.fn();
		setProperty(parent, 'onClick', h1, undefined, undefined);
		setProperty(child, 'onClick', vi.fn(), undefined, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		// Re-render updates handler on parent; it inherits the original _attached
		setProperty(parent, 'onClick', h2, h1, undefined);
		getProxy(parent).call(parent, e);

		expect(h2).toHaveBeenCalledTimes(1);
	});

	it('uses separate proxies and handler slots for capture and non-capture listeners', () => {
		const dom = makeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, undefined, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);
		const normalProxy = getProxy(dom, 0);
		const captureProxy = getProxy(dom, 1);
		expect(normalProxy).not.toBe(captureProxy);

		captureProxy.call(dom, { type: 'click' });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).not.toHaveBeenCalled();

		normalProxy.call(dom, { type: 'click' });
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('shares the same proxy function between elements for the same phase', () => {
		const a = makeDom();
		const b = makeDom();
		setProperty(a, 'onClick', vi.fn(), undefined, undefined);
		setProperty(b, 'onClick', vi.fn(), undefined, undefined);
		expect(getProxy(a)).toBe(getProxy(b));
	});

	it('dispatches to the handler for the matching event type only', () => {
		const dom = makeDom();
		const click = vi.fn();
		const down = vi.fn();
		setProperty(dom, 'onClick', click, undefined, undefined);
		setProperty(dom, 'onMouseDown', down, undefined, undefined);

		const proxy = getProxy(dom, 0);
		proxy.call(dom, { type: 'mousedown' });
		expect(down).toHaveBeenCalledTimes(1);
		expect(click).not.toHaveBeenCalled();
	});
});
