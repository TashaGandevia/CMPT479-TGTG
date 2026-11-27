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

	it('copies props from the original vnode and delegates to createVNode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		const result = cloneElement(vnode, { a: 2, c: 3 });

		expect(result.props).toEqual({ a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides key and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('overrides ref for DOM element types and keeps it out of props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		expect(cloneElement(vnode, { x: 1 }).ref).toBe('oldRef');
	});

	it('puts ref into props for function component types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });

		expect(result.props.ref).toBe('newRef');
		expect(result.ref).toBe('oldRef');
		expect(result.type).toBe(Comp);
	});

	it('handles missing/null props', () => {
		const vnode = { type: 'span', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		expect(cloneElement(vnode, {}).props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const child = { type: 'b' };
		expect(cloneElement(vnode, {}, child).props.children).toBe(child);
	});

	it('sets children to undefined when undefined is passed explicitly', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides props.children', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('passes through props.children when no children arg is given', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
