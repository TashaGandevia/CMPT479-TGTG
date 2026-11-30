import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe(ref);
		expect(result.original).toBe(null);
	});

	it('creates a new props object and does not mutate the original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });

		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('handles undefined or null props argument', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 'a', ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
	});

	it('does not put key or ref into the props', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { key: 'new', ref, other: true });

		expect(result.props).toEqual({ other: true });
		expect(result.props).not.toHaveProperty('key');
		expect(result.props).not.toHaveProperty('ref');
		expect(result.key).toBe('new');
		expect(result.ref).toBe(ref);
	});

	it('overrides the key when provided', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 'new' }).key).toBe('new');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides the ref for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { ref: newRef }).ref).toBe(newRef);
	});

	it('ignores a new ref for function component types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props).toEqual({ ref: newRef });
		expect(result.type).toBe(Comp);
	});

	it('preserves original children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'hello' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
	});

	it('sets children to undefined when undefined is explicitly passed as the third argument', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments override children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'x', 'y');
		expect(result.props.children).toEqual(['x', 'y']);
	});

	it('uses children from props when no children arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('always passes null as the original vnode argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][4]).toBe(null);
	});
});
