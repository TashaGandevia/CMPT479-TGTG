import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the type, copied props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('does not mutate the original vnode props and returns a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });

		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('handles undefined and null props', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 'a', ref: 'b' };
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
	});

	it('overrides key and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('ignores ref override for function component types and keeps vnode ref', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });

		expect(result.ref).toBe('oldRef');
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the existing children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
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

	it('sets children to undefined when explicitly passed undefined', () => {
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
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
