import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function makeDom() {
	const dom = {
		onclick: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
	return dom;
}

// Returns the proxy function that was registered through addEventListener
function getProxy(dom, index = 0) {
	return dom.addEventListener.mock.calls[index][1];
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy listener with the right event name and capture flag', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		const [name, proxy, capture] = dom.addEventListener.mock.calls[0];
		expect(name).toBe('click');
		expect(typeof proxy).toBe('function');
		expect(capture).toBe(false);
	});

	it('uses a different proxy for capture listeners', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		setProperty(dom, 'onClickCapture', vi.fn(), null, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[1][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);
		expect(getProxy(dom, 0)).not.toBe(getProxy(dom, 1));
	});

	it('calls the handler with the event and returns its result', () => {
		const dom = makeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, null, undefined);

		const e = { type: 'click' };
		const result = getProxy(dom).call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('gives each new event a larger _dispatched value', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const proxy = getProxy(dom);

		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		proxy.call(dom, e1);
		proxy.call(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});

	it('passes the event through options.event when defined', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);

		const e = { type: 'click' };
		getProxy(dom).call(dom, e);

		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('does nothing when the element has no _listeners', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		const result = getProxy(dom).call({}, { type: 'click' });
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
	});

	it('ignores events that were dispatched before the handler was attached', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		const e = { type: 'click', _dispatched: -1 };
		const result = getProxy(dom).call(dom, e);

		expect(handler).not.toHaveBeenCalled();
		expect(result).toBeUndefined();
	});

	it('calls the handler for already-dispatched events that started after attach', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		const e = { type: 'click', _dispatched: 1e9 };
		getProxy(dom).call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(e._dispatched).toBe(1e9);
	});

	it('skips handlers attached on a bubbling ancestor during the same event', () => {
		const child = makeDom();
		const parent = makeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		const childProxy = getProxy(child);
		childProxy.call(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// Parent handler attached after the event started (e.g. during re-render)
		setProperty(parent, 'onClick', parentHandler, null, undefined);
		getProxy(parent).call(parent, e);
		expect(parentHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event started when bubbling', () => {
		const child = makeDom();
		const parent = makeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(parent, 'onClick', parentHandler, null, undefined);
		setProperty(child, 'onClick', childHandler, null, undefined);

		const e = { type: 'click' };
		getProxy(child).call(child, e);
		getProxy(parent).call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('invokes the updated handler without adding another listener', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, null, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);

		getProxy(dom).call(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('keeps capture and non-capture handlers separate', () => {
		const dom = makeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, null, undefined);
		setProperty(dom, 'onClickCapture', capture, null, undefined);

		getProxy(dom, 0).call(dom, { type: 'click' });
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).not.toHaveBeenCalled();

		getProxy(dom, 1).call(dom, { type: 'click' });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).toHaveBeenCalledTimes(1);
	});
});
