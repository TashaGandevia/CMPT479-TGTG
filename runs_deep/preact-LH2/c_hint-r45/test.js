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
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with type, merged props, key, ref and NULL', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode, { b: 2 });

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
		expect(args[4]).toBe(NULL);
		expect(result.type).toBe('div');
	});

	it('overrides existing props with new ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3 });
		expect(result.props).toEqual({ a: 1, b: 3 });
	});

	it('does not mutate the original vnode props or the passed props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		const props = { b: 2, key: 'x' };
		cloneElement(vnode, props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(props).toEqual({ b: 2, key: 'x' });
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k' };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode).key).toBe('k');
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when props.key is falsy or missing', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('newRef');
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps vnode.ref when no new ref is given', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		expect(cloneElement(vnode, {}).ref).toBe('oldRef');
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe('newRef');
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('orig');
	});

	it('sets a single children argument as-is', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'span' };
		expect(cloneElement(vnode, {}, child).props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('collects multiple children into an array', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
