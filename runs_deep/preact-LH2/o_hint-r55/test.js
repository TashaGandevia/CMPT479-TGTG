import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone).not.toBe(vnode);
	});

	it('keeps the original key and ref when no overrides are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'orig', ref);
		const clone = cloneElement(vnode, {});
		expect(clone.key).toBe('orig');
		expect(clone.ref).toBe(ref);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('takes key from props and does not put it in props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('takes ref from props for DOM element types and not into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('uses two children as an array', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('an explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('handles undefined props argument', () => {
		const vnode = makeVNode('span', { x: 1 });
		const clone = cloneElement(vnode, undefined, 'kid');
		expect(clone.props).toEqual({ x: 1, children: 'kid' });
	});
});
