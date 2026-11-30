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

	it('copies the props of the original vnode and calls createVNode with null original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1, b: 2 });
		expect(props).not.toBe(vnode.props);
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result.type).toBe('div');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		cloneElement(vnode, { b: 3, c: 4 });

		const props = createVNode.mock.calls[0][1];
		expect(props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props instead of vnode key and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });

		const [, props, key] = createVNode.mock.calls[0];
		expect(key).toBe('new');
		expect(props).not.toHaveProperty('key');
	});

	it('falls back to vnode key when the key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: '' });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		cloneElement(vnode, { ref: newRef });

		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe(newRef);
		expect(props).not.toHaveProperty('ref');
	});

	it('keeps vnode ref when no ref passed', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][3]).toBe('oldRef');
	});

	it('treats ref as a normal prop for function component types', () => {
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });

		const [type, props, , ref] = createVNode.mock.calls[0];
		expect(type).toBe(Comp);
		expect(props.ref).toBe('newRef');
		expect(ref).toBe('oldRef');
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child when three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, 'child');
		expect(createVNode.mock.calls[0][1].children).toBe('child');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is given', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});

	it('handles undefined props', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 1 };
		cloneElement(vnode, undefined);
		const [type, props, key] = createVNode.mock.calls[0];
		expect(type).toBe('span');
		expect(props).toEqual({ x: 1 });
		expect(key).toBe(1);
	});
});
