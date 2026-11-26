import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

function makeDom() {
	const registered = {};
	return {
		onclick: null,
		registered,
		addEventListener: vi.fn(function (name, handler, capture) {
			registered[name + ':' + !!capture] = handler;
		}),
		removeEventListener: vi.fn(function (name, handler, capture) {
			delete registered[name + ':' + !!capture];
		})
	};
}

function dispatch(dom, e, capture = false) {
	const proxy = dom.registered[e.type + ':' + capture];
	return proxy.call(dom, e);
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('registers a proxy that calls the handler with the event and returns its result', () => {
		const dom = makeDom();
		const handler = vi.fn(() => 'result');
		setProperty(dom, 'onClick', handler, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(dom.addEventListener.mock.calls[0][0]).toBe('click');
		expect(dom.addEventListener.mock.calls[0][2]).toBe(false);

		const e = { type: 'click' };
		const result = dispatch(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = makeDom();
		setProperty(dom, 'onClick', () => {}, undefined, undefined);
		const e = { type: 'click' };
		dispatch(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('passes the result of options.event to the handler', () => {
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
		const proxy = dom.registered['click:false'];

		const e = { type: 'click' };
		const result = proxy.call({}, e);
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
		expect(e._dispatched).toBeUndefined();
	});

	it('still calls handlers on ancestors the event bubbles up to', () => {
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

	it('skips handlers attached after the event started dispatching', () => {
		const first = makeDom();
		const firstHandler = vi.fn();
		setProperty(first, 'onClick', firstHandler, undefined, undefined);

		const e = { type: 'click' };
		dispatch(first, e);
		expect(firstHandler).toHaveBeenCalledTimes(1);

		// Element added while the event was being handled
		const late = makeDom();
		const lateHandler = vi.fn();
		setProperty(late, 'onClick', lateHandler, undefined, undefined);

		const result = dispatch(late, e);
		expect(result).toBeUndefined();
		expect(lateHandler).not.toHaveBeenCalled();
	});

	it('uses a separate proxy and handler slot for capture listeners', () => {
		const dom = makeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', normal, undefined, undefined);
		setProperty(dom, 'onClickCapture', capture, undefined, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(2);
		expect(dom.addEventListener.mock.calls[1][2]).toBe(true);

		dispatch(dom, { type: 'click' }, true);
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).not.toHaveBeenCalled();

		dispatch(dom, { type: 'click' }, false);
		expect(normal).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('calls the updated handler without re-adding the listener', () => {
		const dom = makeDom();
		const h1 = vi.fn();
		const h2 = vi.fn();
		setProperty(dom, 'onClick', h1, undefined, undefined);
		setProperty(dom, 'onClick', h2, h1, undefined);

		expect(dom.addEventListener).toHaveBeenCalledTimes(1);
		expect(h2._attached).toBe(h1._attached);

		dispatch(dom, { type: 'click' });
		expect(h1).not.toHaveBeenCalled();
		expect(h2).toHaveBeenCalledTimes(1);
	});

	it('removes the listener when the handler is unset', () => {
		const dom = makeDom();
		const h1 = vi.fn();
		setProperty(dom, 'onClick', h1, undefined, undefined);
		setProperty(dom, 'onClick', null, h1, undefined);
		expect(dom.removeEventListener).toHaveBeenCalledTimes(1);
		expect(dom.registered['click:false']).toBeUndefined();
	});
});
