import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
		createVNode: vi.fn((type, props, key, ref, original) => ({
			type,
			props,
			key,
			ref,
			original
		}))
	};
});

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props, type, key and ref of the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBe(NULL);
	});

	it('does not mutate the original props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides ref for non-function types and keeps it out of props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps the original ref when no ref is passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		expect(cloneElement(vnode, { x: 1 }).ref).toBe('oldRef');
	});

	it('handles undefined props', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 1, ref: null };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe(1);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, {}).props.children).toBe('old');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		expect(cloneElement(vnode, {}, child).props.children).toBe(child);
	});

	it('sets children to undefined if explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('passes the computed arguments to createVNode', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: 'r' };
		cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ a: 1, b: 2 },
			'k',
			'r',
			NULL
		);
	});
});
