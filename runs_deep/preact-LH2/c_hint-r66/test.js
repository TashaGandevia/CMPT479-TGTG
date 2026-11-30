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

	it('calls createVNode with type, copied props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBe(null);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, b: 3 });

		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, b: 3 });
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { x: 'y' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ x: 'y' });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when key is falsy or absent', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('newRef');
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe('oldRef');
	});

	it('does not treat ref as a ref for function component types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe('newRef');
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one child is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when children arg passed explicitly as undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arg is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
