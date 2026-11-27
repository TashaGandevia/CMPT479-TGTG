import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type of the original vnode', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
	});

	it('returns a new vnode object', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('copies the original props when no new props are given', () => {
		const vnode = makeVNode('div', { a: 1, b: 'two' });
		const clone = cloneElement(vnode);
		expect(clone.props).toEqual({ a: 1, b: 'two' });
	});

	it('merges new props and overrides existing ones', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(3);
		expect(clone.props.c).toBe(4);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, b: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('orig-key');
	});

	it('overrides the key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(vnode, { key: 'new-key' });
		expect(clone.key).toBe('new-key');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig-key');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.ref).toBe(ref);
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
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('old');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('does not wrap a single array child', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children arguments', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'from-props' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('uses children from props when no children arguments are given', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
	});

	it('sets children to undefined when explicitly passed as third argument', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('handles undefined props argument', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, undefined, 'x');
		expect(clone.props.a).toBe(1);
		expect(clone.props.children).toBe('x');
	});

	it('handles null props argument', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, null);
		expect(clone.props).toEqual({ a: 1 });
	});
});
