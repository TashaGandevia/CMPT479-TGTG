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

	it('calls createVNode with type, copied props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1]).toEqual({ a: 1 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
		expect(args[4]).toBeNull();
		expect(result).toEqual({
			type: 'div',
			props: { a: 1 },
			key: 'k',
			ref: 'r',
			original: null
		});
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		cloneElement(vnode, { b: 2 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(createVNode.mock.calls[0][1]).not.toBe(vnode.props);
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new' });
		const args = createVNode.mock.calls[0];
		expect(args[2]).toBe('new');
		expect(args[1]).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });
		const args = createVNode.mock.calls[0];
		expect(args[3]).toBe('newRef');
		expect(args[1]).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no ref is passed', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][3]).toBe('oldRef');
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: 'newRef' });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe(Comp);
		expect(args[1].ref).toBe('newRef');
		expect(args[3]).toBe('oldRef');
	});

	it('handles undefined props', () => {
		const vnode = { type: 'span', props: { x: 1 } };
		cloneElement(vnode, undefined);
		expect(createVNode.mock.calls[0][1]).toEqual({ x: 1 });
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][1].children).toBe('old');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, {}, 'new');
		expect(createVNode.mock.calls[0][1].children).toBe('new');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		cloneElement(vnode, {}, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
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
