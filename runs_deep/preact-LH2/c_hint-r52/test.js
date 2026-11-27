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
import { NULL } from '../src/constants';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the type, copied props, key, ref and NULL', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1 });
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBe(NULL);
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	it('does not mutate the original vnode props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { b: 2 });
		const passed = createVNode.mock.calls[0][1];
		expect(passed).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(passed).toEqual({ a: 1, b: 2 });
	});

	it('overrides existing props with new ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles a vnode with undefined props', () => {
		cloneElement({ type: 'span' }, { x: 1 });
		expect(createVNode.mock.calls[0][1]).toEqual({ x: 1 });
	});

	it('uses key from props and removes it from the props object', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });
		const [, props, key] = createVNode.mock.calls[0];
		expect(key).toBe('new');
		expect(props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when the new key is falsy or missing', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][2]).toBe('old');
		cloneElement(vnode, { key: '' });
		expect(createVNode.mock.calls[1][2]).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		cloneElement(vnode, { ref: newRef });
		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe(newRef);
		expect(props).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no ref is given', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][3]).toBe('oldRef');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });
		const [type, props, , ref] = createVNode.mock.calls[0];
		expect(type).toBe(Comp);
		expect(props.ref).toBe('newRef');
		expect(ref).toBe('oldRef');
	});

	it('does not set children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, null, 'child');
		expect(createVNode.mock.calls[0][1].children).toBe('child');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, null, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, null, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});

	it('keeps children from props when no children arguments are passed', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' });
		expect(createVNode.mock.calls[0][1].children).toBe('fromProps');
	});
});
