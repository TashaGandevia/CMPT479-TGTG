import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';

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

	it('calls createVNode with the same type and null as original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.original).toBe(null);
	});

	it('copies props of the original vnode without mutating it', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works with undefined or null props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).key).toBe('k');
	});

	it('keeps key and ref of the original when not overridden', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: 'orig', ref };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
	});

	it('overrides key and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect('key' in result.props).toBe(false);
	});

	it('overrides ref for DOM element types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('for function component types, ref in props is not used as vnode ref but copied into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('falls back to the original ref when the new ref is falsy', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref };
		expect(cloneElement(vnode, { ref: null }).ref).toBe(ref);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('uses a single children argument as is', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'span' };
		const result = cloneElement(vnode, null, child);
		expect(result.props.children).toBe(child);
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicitly passed undefined children overrides existing children', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
