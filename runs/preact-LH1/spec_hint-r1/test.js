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

	it('registers a proxy and invokes the handler with the event, returning its result', () => {
		const dom = createFakeDom();
		const handler = vi.fn().mockReturnValue('result');
		setProperty(dom, 'onClick', handler, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const proxy = getProxy(dom);
		const e = { type: 'click' };
		const ret = proxy.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(ret).toBe('result');
	});

	it('marks the event with a numeric _dispatched clock value on first dispatch', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const e = { type: 'click' };
		proxy.call(dom, e);
		expect(typeof e._dispatched).toBe('number');

		const e2 = { type: 'click' };
		proxy.call(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e._dispatched);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const other = {};
		const e = { type: 'click' };
		const ret = proxy.call(other, e);

		expect(ret).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('passes the event through options.event when defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn().mockReturnValue(1);
		setProperty(dom, 'onClick', handler, null, undefined);
		const proxy = getProxy(dom);

		const mapped = { mapped: true };
		options.event = vi.fn().mockReturnValue(mapped);

		const e = { type: 'click' };
		proxy.call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('invokes handlers on every element the same event bubbles through if attached before dispatch', () => {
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
	});

	it('skips handlers attached after the event started dispatching', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Handler added to the parent while the event is being dispatched
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		const ret = getProxy(parent).call(parent, e);

		expect(ret).toBeUndefined();
		expect(parentHandler).not.toHaveBeenCalled();
	});

	it('uses the capture-specific listener for Capture event props', () => {
		const dom = createFakeDom();
		const captureHandler = vi.fn().mockReturnValue('cap');
		const bubbleHandler = vi.fn().mockReturnValue('bub');
		setProperty(dom, 'onClickCapture', captureHandler, null, undefined);
		setProperty(dom, 'onClick', bubbleHandler, null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[0][2]).toBe(true);
		expect(dom.addEventListener.mock.calls[1][2]).toBe(false);

		const captureProxy = getProxy(dom, 0);
		const bubbleProxy = getProxy(dom, 1);
		expect(captureProxy).not.toBe(bubbleProxy);

		expect(captureProxy.call(dom, { type: 'click' })).toBe('cap');
		expect(bubbleProxy.call(dom, { type: 'click' })).toBe('bub');
		expect(captureHandler).toHaveBeenCalledTimes(1);
		expect(bubbleHandler).toHaveBeenCalledTimes(1);
	});

	it('calls the latest handler after the prop is updated, without re-adding the listener', () => {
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

	it('still invokes an updated handler for an event that was already dispatched elsewhere', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentOld = vi.fn();
		const parentNew = vi.fn();
		setProperty(child, 'onClick', childHandler, null, undefined);
		setProperty(parent, 'onClick', parentOld, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);

		// Replacing the handler keeps the original _attached time
		setProperty(parent, 'onClick', parentNew, parentOld, undefined);
		getProxy(parent).call(parent, e);

		expect(parentOld).not.toHaveBeenCalled();
		expect(parentNew).toHaveBeenCalledTimes(1);
	});
});
