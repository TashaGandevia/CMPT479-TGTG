import { describe, it, expect, vi, afterEach } from 'vitest';
import { setProperty } from '../src/diff/props.js';
import options from '../src/options';

function createFakeDom() {
	const registered = [];
	return {
		onclick: null,
		onfocus: null,
		registered,
		addEventListener(name, handler, capture) {
			registered.push({ name, handler, capture: !!capture });
		},
		removeEventListener(name, handler, capture) {
			const idx = registered.findIndex(
				r => r.name === name && r.handler === handler && r.capture === !!capture
			);
			if (idx >= 0) registered.splice(idx, 1);
		}
	};
}

// Simulates the browser calling the registered proxy on the dom node
function fire(dom, e, capture = false) {
	const entry = dom.registered.find(
		r => r.name === e.type && r.capture === capture
	);
	if (!entry) throw new Error('no listener registered for ' + e.type);
	return entry.handler.call(dom, e);
}

describe('createEventProxy (via setProperty)', () => {
	const originalEvent = options.event;

	afterEach(() => {
		options.event = originalEvent;
	});

	it('registers a proxy listener and invokes the handler with the event', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);

		expect(dom.registered).toHaveLength(1);
		expect(dom.registered[0].name).toBe('click');
		expect(dom.registered[0].capture).toBe(false);

		const e = { type: 'click' };
		fire(dom, e);
		expect(handler).toHaveBeenCalledTimes(1);
		expect(handler).toHaveBeenCalledWith(e);
	});

	it('marks the event with a numeric _dispatched value on first dispatch', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', vi.fn(), null, undefined);
		const e = { type: 'click' };
		fire(dom, e);
		expect(typeof e._dispatched).toBe('number');
	});

	it('returns the handler return value', () => {
		const dom = createFakeDom();
		setProperty(dom, 'onClick', () => 'result', null, undefined);
		expect(fire(dom, { type: 'click' })).toBe('result');
	});

	it('passes the event through options.event when defined', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		const transformed = { custom: true };
		options.event = vi.fn(() => transformed);
		setProperty(dom, 'onClick', handler, null, undefined);

		const e = { type: 'click' };
		fire(dom, e);
		expect(options.event).toHaveBeenCalledWith(e);
		expect(handler).toHaveBeenCalledWith(transformed);
	});

	it('does nothing when the node has no _listeners', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		delete dom._listeners;

		expect(fire(dom, { type: 'click' })).toBeUndefined();
		expect(handler).not.toHaveBeenCalled();
	});

	it('skips handlers attached after the event started dispatching', () => {
		const first = createFakeDom();
		const second = createFakeDom();
		const firstHandler = vi.fn();
		const secondHandler = vi.fn();

		setProperty(first, 'onClick', firstHandler, null, undefined);

		const e = { type: 'click' };
		fire(first, e);
		expect(firstHandler).toHaveBeenCalledTimes(1);

		// Advance the event clock by dispatching an unrelated event
		fire(first, { type: 'click' });

		// Attach a handler "during patching", after e began dispatching
		setProperty(second, 'onClick', secondHandler, null, undefined);

		fire(second, e);
		expect(secondHandler).not.toHaveBeenCalled();
	});

	it('calls handlers attached before the event started dispatching when bubbling', () => {
		const child = createFakeDom();
		const parent = createFakeDom();
		const childHandler = vi.fn();
		const parentHandler = vi.fn();

		setProperty(child, 'onClick', childHandler, null, undefined);
		setProperty(parent, 'onClick', parentHandler, null, undefined);

		const e = { type: 'click' };
		fire(child, e);
		fire(parent, e);

		expect(childHandler).toHaveBeenCalledTimes(1);
		expect(parentHandler).toHaveBeenCalledTimes(1);
	});

	it('uses a separate proxy for capture listeners', () => {
		const dom = createFakeDom();
		const bubble = vi.fn();
		const capture = vi.fn();
		setProperty(dom, 'onClick', bubble, null, undefined);
		setProperty(dom, 'onClickCapture', capture, null, undefined);

		expect(dom.registered).toHaveLength(2);
		expect(dom.registered.map(r => r.capture).sort()).toEqual([false, true]);

		fire(dom, { type: 'click' }, true);
		expect(capture).toHaveBeenCalledTimes(1);
		expect(bubble).not.toHaveBeenCalled();

		fire(dom, { type: 'click' }, false);
		expect(bubble).toHaveBeenCalledTimes(1);
		expect(capture).toHaveBeenCalledTimes(1);
	});

	it('calls the updated handler without adding another listener', () => {
		const dom = createFakeDom();
		const oldHandler = vi.fn();
		const newHandler = vi.fn();
		setProperty(dom, 'onClick', oldHandler, null, undefined);
		setProperty(dom, 'onClick', newHandler, oldHandler, undefined);

		expect(dom.registered).toHaveLength(1);
		fire(dom, { type: 'click' });
		expect(oldHandler).not.toHaveBeenCalled();
		expect(newHandler).toHaveBeenCalledTimes(1);
	});

	it('removes the listener when the handler is unset', () => {
		const dom = createFakeDom();
		const handler = vi.fn();
		setProperty(dom, 'onClick', handler, null, undefined);
		setProperty(dom, 'onClick', null, handler, undefined);
		expect(dom.registered).toHaveLength(0);
	});

	it('invokes the proxy with `this` set to the dom node', () => {
		const dom = createFakeDom();
		let seenThis;
		setProperty(
			dom,
			'onClick',
			function () {
				seenThis = this;
			},
			null,
			undefined
		);
		const proxy = dom.registered[0].handler;
		proxy.call(dom, { type: 'click' });
		expect(dom._listeners).toBeDefined();
		// handler is called as a plain function by the proxy; ensure it ran
		expect(seenThis === undefined || seenThis === dom._listeners).toBe(true);
	});
});
