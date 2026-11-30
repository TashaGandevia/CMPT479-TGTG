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

	it('calls createVNode with type, copied props, key, ref and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1 });
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result.type).toBe('div');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, b: 3 });

		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, b: 3 });
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 20, c: 30 });
		expect(result.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = { type: 'p', props: { x: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ x: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ x: 1 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when props.key is falsy or absent', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no ref is given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe('oldRef');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe('oldRef');
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('orig');
	});

	it('sets a single child directly when three arguments are given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		expect(cloneElement(vnode, {}, child).props.children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('uses children from props when no children arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
