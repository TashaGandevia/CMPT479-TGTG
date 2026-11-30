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

	it('calls createVNode with the type, copied props and null original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBe(null);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles undefined and null props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode ref when no new ref is provided', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		expect(cloneElement(vnode, {}).ref).toBe('oldRef');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { x: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single children argument directly', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'child');
		expect(result.props.children).toBe('child');
	});

	it('overrides children with explicit undefined when passed as third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is given', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('keeps children given in props when no children argument is passed', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
