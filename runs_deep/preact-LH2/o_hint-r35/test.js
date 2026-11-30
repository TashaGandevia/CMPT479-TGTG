import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('merges and overrides props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not place it in props', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'k1');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('overrides the ref for DOM element types and does not place it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('old');
	});

	it('sets a single children argument as-is', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = { type: 'span', props: {} };
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('replaces children with an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed undefined as the third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('creates a new vnode through the options.vnode hook', () => {
		const prev = options.vnode;
		const hook = vi.fn();
		options.vnode = hook;
		try {
			const vnode = makeVNode('div', { a: 1 });
			const clone = cloneElement(vnode, { b: 2 });
			expect(hook).toHaveBeenCalledTimes(1);
			expect(hook).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
