import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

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

	it('copies the type and props of the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(createVNode).toHaveBeenCalledTimes(1);
	});

	it('passes NULL as the original argument', () => {
		const vnode = { type: 'div', props: {}, key: NULL, ref: NULL };
		const result = cloneElement(vnode);
		expect(result.original).toBe(NULL);
	});

	it('does not mutate the original props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: NULL, ref: NULL };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: NULL, ref: NULL };
		const result = cloneElement(vnode, { b: 'x', c: 'y' });
		expect(result.props).toEqual({ a: 1, b: 'x', c: 'y' });
	});

	it('extracts key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: NULL };
		const result = cloneElement(vnode, { key: 'new', a: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ a: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: NULL };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('extracts ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: NULL, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the original ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: NULL, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: NULL, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: NULL, ref: NULL };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('does not touch children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: NULL,
			ref: NULL
		};
		expect(cloneElement(vnode, {}).props.children).toBe('orig');
	});

	it('sets a single child as is when exactly three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: NULL,
			ref: NULL
		};
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: NULL,
			ref: NULL
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: NULL, ref: NULL };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: NULL, ref: NULL };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('props.children is used when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: NULL,
			ref: NULL
		};
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
