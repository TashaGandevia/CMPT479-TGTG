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

	it('calls createVNode with the type, key, ref of the original vnode and null original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
		expect(result.props).toEqual({ a: 1 });
	});

	it('does not mutate the original vnode props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 2 });

		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides existing props with the given ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3 });
		expect(result.props).toEqual({ a: 1, b: 3 });
	});

	it('handles null or undefined props', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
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
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no ref is provided', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		expect(cloneElement(vnode, {}).ref).toBe('oldRef');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe('newRef');
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const child = { type: 'span' };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets multiple children as an array', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('keeps children from props when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
