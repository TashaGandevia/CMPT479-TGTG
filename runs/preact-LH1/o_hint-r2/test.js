import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options.js';

function createFakeDom() {
	const registered = [];
	return {
		onclick: null,
		registered,
		addEventListener(name, fn, capture) {
			registered.push({ name, fn, capture });
		},
		removeEventListener() {}
	};
}

function attach(dom, propName, handler) {
	const before = dom.registered.length;
	setProperty(dom, propName, handler, undefined, undefined);
	return dom.registered[before];
}

describe('createEventProxy (via setProperty)', () => {
	afterEach(() => {
		delete options.event;
	});

	it('calls the attached handler with the event and returns its result', () => {
		const dom = createFakeDom();
		const handler = vi.fn(() => 'result');
		const reg = attach(dom, 'onClick', handler);

		expect(reg.name).toBe('click');
		const e = { type: 'click' };
		const result = reg.fn.call(dom, e);

		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
		expect(result).toBe('result');
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = createFakeDom();
		const reg = attach(dom, 'onClick', vi.fn());
		const e = { type: 'click' };
		reg.fn.call(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('does not reassign _dispatched when the event bubbles again', () => {
		const dom1 = createFakeDom();
		const dom2 = createFakeDom();
		const reg2 = attach(dom2, 'onClick', vi.fn());
		const reg1 = attach(dom1, 'onClick', vi.fn());
		const e = { type: 'click' };
		reg1.fn.call(dom1, e);
		const first = e._dispatched;
		reg2.fn.call(dom2, e);
		expect(e._dispatched).toBe(first);
	});

	it('passes the event through options.event when defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const reg = attach(dom, 'onClick', handler);
		const mapped = { mapped: true };
		options.event = vi.fn(() => mapped);
		const e = { type: 'click' };
		reg.fn.call(dom, e);
		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(mapped);
	});

	it('does nothing and returns undefined when the element has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const reg = attach(dom, 'onClick', handler);
		const result = reg.fn.call({}, { type: 'click' });
		expect(result).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
	});

	it('skips handlers attached after the event started dispatching', () => {
		const early = createFakeDom();
		const late = createFakeDom();
		const earlyHandler = vi.fn();
		const lateHandler = vi.fn();
		const earlyReg = attach(early, 'onClick', earlyHandler);

		const e = { type: 'click' };
		earlyReg.fn.call(early, e);
		expect(earlyHandler).toHaveBeenCalledTimes(1);

		// Attached during "patching" after the event began dispatching
		const lateReg = attach(late, 'onClick', lateHandler);
		const result = lateReg.fn.call(late, e);

		expect(result).toBeUndefined();
		expect(lateHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event started dispatching when bubbling', () => {
		const parent = createFakeDom();
		const child = createFakeDom();
		const parentHandler = vi.fn();
		const childHandler = vi.fn();
		const parentReg = attach(parent, 'onClick', parentHandler);
		const childReg = attach(child, 'onClick', childHandler);

		const e = { type: 'click' };
		childReg.fn.call(child, e);
		parentReg.fn.call(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('uses a separate proxy and handler lookup for capture listeners', () => {
		const dom = createFakeDom();
		const normal = vi.fn();
		const capture = vi.fn();
		const normalReg = attach(dom, 'onClick', normal);
		const captureReg = attach(dom, 'onClickCapture', capture);

		expect(normalReg.capture).toBe(false);
		expect(captureReg.capture).toBe(true);
		expect(captureReg.fn).not.toBe(normalReg.fn);

		captureReg.fn.call(dom, { type: 'click' });
		expect(capture).toHaveBeenCalledTimes(1);
		expect(normal).not.toHaveBeenCalled();

		normalReg.fn.call(dom, { type: 'click' });
		expect(normal).toHaveBeenCalledTimes(1);
	});

	it('invokes the latest handler when the handler is replaced', () => {
		const dom = createFakeDom();
		const first = vi.fn();
		const second = vi.fn();
		const reg = attach(dom, 'onClick', first);
		setProperty(dom, 'onClick', second, first, undefined);
		// no extra listener should be registered
		expect(dom.registered.length).toBe(1);

		reg.fn.call(dom, { type: 'click' });
		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledTimes(1);
	});
});
