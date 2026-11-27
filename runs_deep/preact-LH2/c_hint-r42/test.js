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

	it('copies the props of the original vnode without mutating it', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('passes null as the original argument', () => {
		cloneElement({ type: 'div', props: {} });
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles undefined props', () => {
		const vnode = { type: 'span', props: { x: 1 } };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ x: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to the vnode ref when no new ref is given', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		expect(cloneElement(vnode, {}).ref).toBe('oldRef');
	});

	it('treats ref as a normal prop for function-type vnodes', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe('oldRef');
	});

	it('does not touch children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		expect(cloneElement(vnode, {}).props.children).toBe('orig');
		expect(cloneElement(vnode).props.children).toBe('orig');
	});

	it('sets a single child directly (not as an array)', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('sets an explicitly undefined single child', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets multiple children as an array', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('keeps children from props if no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
