import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';
import { NULL } from '../src/constants';

vi.mock('../src/create-element', () => ({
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

	it('copies the props of the original vnode and passes type through', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.original).toBe(NULL);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props when provided and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when no key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'span' };
		const result = cloneElement(vnode, null, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props.children).toBeUndefined();
		expect('children' in result.props).toBe(true);
	});

	it('sets children as an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('handles null props', () => {
		const vnode = { type: 'p', props: { x: 1 }, key: 'k' };
		const result = cloneElement(vnode, null);
		expect(result.props).toEqual({ x: 1 });
		expect(result.key).toBe('k');
	});
});
