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

	it('calls createVNode with the vnode type and a null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.original).toBeNull();
	});

	it('copies the original props and does not mutate them', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new', x: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ x: 1 });
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('falls back to vnode.key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
		expect(result.type).toBe(Comp);
	});

	it('leaves children untouched when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'span' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('keeps children from props when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
