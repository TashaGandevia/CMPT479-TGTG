import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	})),
	createElement: vi.fn(),
	Fragment: vi.fn(),
	createRef: vi.fn(),
	isValidElement: vi.fn()
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the vnode type and copied props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode, undefined);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1, b: 2 });
		expect(props).not.toBe(vnode.props);
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result).toEqual({
			type: 'div',
			props: { a: 1, b: 2 },
			key: 'k',
			ref: 'r',
			original: null
		});
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles null props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		cloneElement(vnode, null);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });
		const [, props, key] = createVNode.mock.calls[0];
		expect(key).toBe('new');
		expect(props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		cloneElement(vnode, { ref: newRef });
		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe(newRef);
		expect(props).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no ref is passed', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][3]).toBe('oldRef');
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => {};
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'x' });
		const [type, props, , ref] = createVNode.mock.calls[0];
		expect(type).toBe(Comp);
		expect(props.ref).toBe('x');
		expect(ref).toBe('oldRef');
	});

	it('leaves children untouched when only two arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child directly when three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, 'new');
		expect(createVNode.mock.calls[0][1].children).toBe('new');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});
});
