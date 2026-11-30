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

	it('copies type, props, key and ref from the original vnode when no overrides are given', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe(ref);
		expect(result.original).toBe(null);
	});

	it('creates a new props object and does not mutate the original props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { a: 2, c: 3 });

		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('old');
	});

	it('overrides ref for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types and keeps the original ref', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { x: 1 });

		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: undefined, ref: undefined };
		const child = { type: 'span' };
		const result = cloneElement(vnode, {}, child);

		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when three arguments are passed and the third is undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(result.props.children).toBe('explicit');
	});

	it('handles undefined/null props argument', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: undefined };

		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});
});
