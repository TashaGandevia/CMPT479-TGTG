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

function makeVNode(overrides) {
	return Object.assign(
		{
			type: 'div',
			props: { a: 1, b: 2, children: 'child' },
			key: 'origKey',
			ref: 'origRef'
		},
		overrides
	);
}

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the same type and copied props', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2, children: 'child' });
		expect(result.props).not.toBe(vnode.props);
	});

	it('passes null as the original argument', () => {
		cloneElement(makeVNode());
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('keeps the original key and ref when none are provided', () => {
		const result = cloneElement(makeVNode(), { a: 5 });
		expect(result.key).toBe('origKey');
		expect(result.ref).toBe('origRef');
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { a: 10, c: 3 });

		expect(result.props).toEqual({ a: 10, b: 2, c: 3, children: 'child' });
		expect(vnode.props).toEqual({ a: 1, b: 2, children: 'child' });
	});

	it('does not put key into props and uses it as the new key', () => {
		const result = cloneElement(makeVNode(), { key: 'newKey' });
		expect(result.key).toBe('newKey');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const result = cloneElement(makeVNode(), { key: 0 });
		expect(result.key).toBe('origKey');
	});

	it('uses the new ref for non-function types and keeps it out of props', () => {
		const newRef = () => {};
		const result = cloneElement(makeVNode(), { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('does not use the ref as the vnode ref for function (component) types', () => {
		const Comp = () => null;
		const vnode = makeVNode({ type: Comp, ref: 'compRef' });
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe('compRef');
		expect(result.props.ref).toBe(newRef);
		expect(result.type).toBe(Comp);
	});

	it('handles null and undefined props', () => {
		expect(cloneElement(makeVNode(), null).props).toEqual({
			a: 1,
			b: 2,
			children: 'child'
		});
		expect(cloneElement(makeVNode(), undefined).props).toEqual({
			a: 1,
			b: 2,
			children: 'child'
		});
	});

	it('keeps existing children when no children argument is passed', () => {
		const result = cloneElement(makeVNode(), { a: 2 });
		expect(result.props.children).toBe('child');
	});

	it('replaces children with a single child argument', () => {
		const result = cloneElement(makeVNode(), null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when an explicit undefined child is passed', () => {
		const result = cloneElement(makeVNode(), null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('creates a children array when multiple children are passed', () => {
		const result = cloneElement(makeVNode(), null, 'x', 'y', 'z');
		expect(result.props.children).toEqual(['x', 'y', 'z']);
	});

	it('children argument overrides children given in props', () => {
		const result = cloneElement(makeVNode(), { children: 'fromProps' }, 'arg');
		expect(result.props.children).toBe('arg');
	});

	it('keeps children given in props when no children argument is passed', () => {
		const result = cloneElement(makeVNode(), { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});
});
