import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies the props of the original vnode without mutating it', () => {
		const original = makeVNode('div', { a: 1, b: 2 }, 'k', 'r');
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(original.props);
		expect(original.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps key and ref of the original when none are given', () => {
		const original = makeVNode('div', {}, 'k', 'r');
		const clone = cloneElement(original, { x: 1 });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe('r');
		expect(clone.props.x).toBe(1);
	});

	it('overrides and adds props', () => {
		const original = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(original.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props is undefined or null', () => {
		const original = makeVNode('div', { a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
	});

	it('takes key from props and does not put it into props', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = makeVNode('div', {}, 'old');
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('takes ref from props for DOM (non-function) types', () => {
		const newRef = () => {};
		const original = makeVNode('div', {}, null, 'oldRef');
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a ref for function (component) types', () => {
		function Comp() {}
		const newRef = () => {};
		const oldRef = () => {};
		const original = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(original, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const original = makeVNode('div', { children: 'old' });
		const child = { type: 'b' };
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('preserves the vnode type for component types', () => {
		function Comp() {}
		const clone = cloneElement(makeVNode(Comp, { a: 1 }), { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});

	it('creates a fresh vnode and invokes the options.vnode hook', () => {
		const hook = vi.fn();
		options.vnode = hook;

		const original = makeVNode('div', { a: 1 });
		const clone = cloneElement(original);

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
