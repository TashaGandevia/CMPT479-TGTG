import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

function makeDom() {
	return {
		onclick: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn()
	};
}

// Get the proxy registered through addEventListener for the given event type
function getProxy(dom, type = 'click', capture = false) {
	const call = dom.addEventListener.mock.calls.find(
		c => c[0] === type && c[2] === capture
	);
	return call && call[1];
}

function dispatch(dom, e, type = 'click', capture = false) {
	const proxy = getProxy(dom, type, capture);
	return proxy.call(dom, e);
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy listener and invokes the handler with the event', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const e = { type: 'click' };
		dispatch(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('marks the event with a _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const e = { type: 'click' };
		dispatch(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('returns the return value of the handler', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', () => 'result', undefined, undefined);
		expect(dispatch(dom, { type: 'click' })).toBe('result');
	});

	it('passes the event through options.event when defined', () => {
		const dom = makeDom();
		const handler = vi.fn();
		const transformed = { custom: true };
		options.event = vi.fn(() => transformed);
		setProperty(dom, 'onClick', handler, undefined, undefined);

		const e = { type: 'click' };
		dispatch(dom, e);
		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(transformed);
	});

	it('does nothing when the element has no _listeners', () => {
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

	it('calls handlers on multiple elements for the same bubbling event if attached before dispatch', () => {
		const child = makeDom();
		const parent = makeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();
		setProperty(child, 'onClick', childHandler, undefined, undefined);
		setProperty(parent, 'onClick', parentHandler, undefined, undefined);

		const e = { type: 'click' };
		dispatch(child, e);
		dispatch(parent, e);
		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('skips handlers attached during dispatch of the same event', () => {
		const child = makeDom();
		const parent = makeDom();
		const lateHandler = vi.fn();

		const childHandler = vi.fn(() => {
			// attach a new listener while the event is being dispatched
			setProperty(parent, 'onClick', lateHandler, undefined, undefined);
		});
		setProperty(child, 'onClick', childHandler, undefined, undefined);

		const e = { type: 'click' };
		dispatch(child, e);
		expect(childHandler).toHaveBeenCalledTimes(1);

		// the event bubbles to the parent
		dispatch(parent, e);
		expect(lateHandler).not.toHaveBeenCalled();

		// a brand new event does reach it
		dispatch(parent, { type: 'click' });
		expect(lateHandler).toHaveBeenCalledTimes(1);
	});

	it('uses the latest handler when the prop is updated without re-adding the listener', () => {
		const dom = makeDom();
		const first = vi.fn();
		const second = vi.fn();
		setProperty(dom, 'onClick', first, undefined, undefined);
		setProperty(dom, 'onClick', second, first, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		dispatch(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});

	it('keeps a handler updated mid-dispatch eligible when the old one was attached earlier', () => {
		const child = makeDom();
		const parent = makeDom();
		const parentFirst = vi.fn();
		const parentSecond = vi.fn();
		setProperty(parent, 'onClick', parentFirst, undefined, undefined);

		setProperty(
			child,
			'onClick',
			() => {
				setProperty(parent, 'onClick', parentSecond, parentFirst, undefined);
			},
			undefined,
			undefined
		);

		const e = { type: 'click' };
		dispatch(child, e);
		dispatch(parent, e);
		expect(parentFirst).not.toHaveBeenCalled();
		expect(parentSecond).toHaveBeenCalledTimes(1);
	});

	it('uses a separate proxy and listener key for capture handlers', () => {
		const dom = makeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, undefined, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(getProxy(dom, 'click', true)).toBeTypeOf('function');
		expect(getProxy(dom, 'click', true)).not.toBe(getProxy(dom, 'click', false));

		dispatch(dom, { type: 'click' }, 'click', true);
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).not.toHaveBeenCalled();

		dispatch(dom, { type: 'click' }, 'click', false);
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('removes the listener when the value is cleared', () => {
		const dom = makeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, undefined, undefined);
		const proxy = getProxy(dom);
		setProperty(dom, 'onClick', null, handler, undefined);

		expect(dom.removeEventListener).toHaveBeenCalledWith('click', proxy, false);
	});

	it('assigns increasing _dispatched values to successive events', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', vi.fn(), undefined, undefined);
		const e1 = { type: 'click' };
		const e2 = { type: 'click' };
		dispatch(dom, e1);
		dispatch(dom, e2);
		expect(e2._dispatched).toBeGreaterThan(e1._dispatched);
	});
});
