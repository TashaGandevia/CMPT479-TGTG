import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('returns the result of createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		const result = cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	it('keeps the type and copies props from the original vnode', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode);
		expect(result.type).toBe('span');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('passes null as the original vnode argument', () => {
		cloneElement({ type: 'div', props: {} }, {});
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('uses key from props and removes it from props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode.key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to vnode.key when the given key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the vnode ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('handles undefined props argument with children', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		const result = cloneElement(vnode, undefined, 'x', 'y');
		expect(result.props).toEqual({ a: 1, children: ['x', 'y'] });
	});
});
