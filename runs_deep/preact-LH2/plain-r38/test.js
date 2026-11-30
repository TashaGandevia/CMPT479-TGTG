import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

function makeVNode(type, props, key, ref) {
	return createVNode(type, props, key, ref, undefined);
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props).toEqual({ id: 'b', title: 't', className: 'c' });
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null props', () => {
		const vnode = makeVNode('span', { id: 'a' }, undefined, undefined);
		const clone = cloneElement(vnode, null);
		expect(clone.props).toEqual({ id: 'a' });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('orig');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		const clone = cloneElement(vnode, {});
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not override the ref for component vnodes, passing it as a prop instead', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('explicitly passing undefined as the children clears children', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('does not mutate the original vnode children when cloning with new children', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		cloneElement(vnode, null, 'x', 'y');
		expect(vnode.props.children).toBe('hello');
	});
});
