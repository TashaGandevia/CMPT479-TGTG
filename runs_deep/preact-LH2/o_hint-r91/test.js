import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'orig', ref);
		const clone = cloneElement(vnode, { x: 1 });
		expect(clone.key).toBe('orig');
		expect(clone.ref).toBe(ref);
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

	it('overrides the ref for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one child is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passing an array as the single child keeps that array', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('explicitly passing undefined children overrides the original children', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children passed as an argument override children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('does not mutate the original vnode', () => {
		const props = { a: 1 };
		const vnode = makeVNode('div', props, 'k', undefined);
		cloneElement(vnode, { a: 2, key: 'z' }, 'child');
		expect(vnode.props).toBe(props);
		expect(props).toEqual({ a: 1 });
		expect(vnode.key).toBe('k');
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const vnode = makeVNode(Comp, { a: 1 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
