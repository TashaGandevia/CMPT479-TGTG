import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type and copies props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});

	it('returns a new vnode and a new props object, leaving the original untouched', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, { a: 2, c: 3 });
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(clone.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 'x', c: 'y' });
		expect(clone.props).toEqual({ a: 1, b: 'x', c: 'y' });
	});

	it('handles null / undefined props', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not place it into props', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old');
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('overrides the ref for DOM element types and does not place it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a vnode ref for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode(Comp, {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { a: 1 });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('does not wrap an array child passed as the third argument', () => {
		const vnode = makeVNode('div', {});
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, {}, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the explicit children argument', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, {}, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});
});
