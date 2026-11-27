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

	it('copies type, props, key and ref from the original vnode', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a' });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('does not mutate the original props and creates a new props object', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: null, ref: null };
		const result = cloneElement(vnode, { id: 'b', title: 't' });
		expect(vnode.props).toEqual({ id: 'a' });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ id: 'b', title: 't' });
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('overrides ref for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => {};
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('sets a single child directly when exactly 3 arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to an array when more than 3 arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed undefined as third arg', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children', undefined);
	});

	it('keeps original children when no children args are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.props.children).toBe('old');
	});

	it('works with undefined or null props', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});
});
