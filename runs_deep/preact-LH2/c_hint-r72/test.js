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

function makeVNode(overrides) {
	return Object.assign(
		{
			type: 'div',
			props: { a: 1, b: 2 },
			key: 'k',
			ref: 'r'
		},
		overrides
	);
}

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with type, copied props, key, ref and null original', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
		expect(args[4]).toBeNull();
		expect(result.type).toBe('div');
	});

	it('does not mutate the original vnode props and creates a new props object', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(vnode.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('overrides the key when provided in props and does not put it in props', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { key: 'newKey' });

		expect(result.key).toBe('newKey');
		expect(result.props).not.toHaveProperty('key');
	});

	it('keeps the original key when props.key is falsy', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('k');
	});

	it('overrides the ref for non-function types and does not put it in props', () => {
		const vnode = makeVNode();
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref and puts ref in props for function component types', () => {
		function Comp() {}
		const vnode = makeVNode({ type: Comp, ref: 'origRef' });
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe('origRef');
		expect(result.props.ref).toBe(newRef);
	});

	it('works when props is undefined or null', () => {
		const vnode = makeVNode();
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1, b: 2 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1, b: 2 });
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = makeVNode({ props: { children: 'old' } });
		const result = cloneElement(vnode, { x: 1 });

		expect(result.props.children).toBe('old');
	});

	it('sets a single child directly when three arguments are passed', () => {
		const vnode = makeVNode({ props: { children: 'old' } });
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = makeVNode({ props: { children: 'old' } });
		const result = cloneElement(vnode, {}, undefined);

		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(result.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = makeVNode();
		const result = cloneElement(vnode, { children: 'fromProps' });

		expect(result.props.children).toBe('fromProps');
	});
});
