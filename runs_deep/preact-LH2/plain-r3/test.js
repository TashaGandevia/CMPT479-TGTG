import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

function makeVNode(type, props, key, ref) {
	return createVNode(type, props, key, ref, null);
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' }, undefined, undefined);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 'two' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges new props and overrides existing ones without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('orig');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig', undefined);
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		function Comp() {}
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when children argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'from props' }, 'from arg');
		expect(clone.props.children).toBe('from arg');
	});

	it('works when props is null or undefined', () => {
		const vnode = makeVNode('span', { a: 1 }, 'k', undefined);
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null, 'child').props.children).toBe('child');
	});

	it('preserves function component types', () => {
		function Comp() {}
		const vnode = makeVNode(Comp, { x: 1 }, undefined, undefined);
		const clone = cloneElement(vnode, { y: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ x: 1, y: 2 });
	});
});
