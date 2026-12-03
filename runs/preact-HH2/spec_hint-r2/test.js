import { describe, it, expect, vi } from 'vitest';
import { h, render } from 'preact';
import { useState } from '../hooks/src/index.js';

function createParent() {
	if (typeof document !== 'undefined') {
		return document.createElement('div');
	}
	// Minimal fake container; the test components render null so no real DOM is needed
	return {
		nodeType: 1,
		localName: 'div',
		nodeName: 'DIV',
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		appendChild() {},
		insertBefore() {},
		removeChild() {}
	};
}

const tick = () => new Promise(resolve => setTimeout(resolve, 20));

function mount(initial) {
	const seen = [];
	let setter;
	function Comp() {
		const [state, set] = useState(initial);
		setter = set;
		seen.push(state);
		return null;
	}
	render(h(Comp, null), createParent());
	return {
		seen,
		set: v => setter(v),
		last: () => seen[seen.length - 1]
	};
}

describe('invokeOrReturn (via useState)', () => {
	it('returns the initial non-function state unchanged', () => {
		expect(mount(5).last()).toBe(5);
		expect(mount('abc').last()).toBe('abc');
		expect(mount(0).last()).toBe(0);
		expect(mount(null).last()).toBe(null);
		expect(mount(undefined).last()).toBe(undefined);
	});

	it('returns a non-function value passed to the setter as-is', async () => {
		const c = mount(1);
		c.set(42);
		await tick();
		expect(c.last()).toBe(42);
	});

	it('returns the same object reference for object values', async () => {
		const c = mount({ a: 1 });
		const obj = { b: 2 };
		c.set(obj);
		await tick();
		expect(c.last()).toBe(obj);
	});

	it('handles falsy non-function values', async () => {
		const c = mount('x');
		c.set(0);
		await tick();
		expect(c.last()).toBe(0);

		c.set('');
		await tick();
		expect(c.last()).toBe('');

		c.set(null);
		await tick();
		expect(c.last()).toBe(null);

		c.set(false);
		await tick();
		expect(c.last()).toBe(false);
	});

	it('invokes a function argument with the previous state and returns its result', async () => {
		const c = mount(10);
		const fn = vi.fn(prev => prev + 5);
		c.set(fn);
		await tick();
		expect(fn).toHaveBeenCalledWith(10);
		expect(c.last()).toBe(15);
	});

	it('passes the latest state to successive functional updates', async () => {
		const c = mount(1);
		c.set(p => p + 1);
		await tick();
		c.set(p => p * 10);
		await tick();
		expect(c.last()).toBe(20);
	});

	it('uses the function result even when it is an object', async () => {
		const c = mount({ count: 1 });
		c.set(prev => ({ count: prev.count + 1 }));
		await tick();
		expect(c.last()).toEqual({ count: 2 });
	});

	it('supports a function updater returning a falsy value', async () => {
		const c = mount(7);
		c.set(() => 0);
		await tick();
		expect(c.last()).toBe(0);
	});

	it('does not call the initial state if it is a function but is passed directly (non-lazy)', () => {
		// useState hands the initial value through the reducer state, not through invokeOrReturn
		const init = vi.fn(() => 3);
		const c = mount(init);
		expect(typeof c.last()).toBe('function');
	});
});
