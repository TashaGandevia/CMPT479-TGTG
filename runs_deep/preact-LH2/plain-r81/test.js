import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps the type and copies the props of the original vnode', () => {
		const vnode = createVNode('div', { id: 'a', title: 'b' }, undefined, undefined);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createVNode('div', { id: 'a', title: 'b' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props).toEqual({ id: 'z', title: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 'b' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = {};
		const vnode = createVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses the key from props and does not copy it into props', () => {
		const vnode = createVNode('div', {}, 'k1', undefined);
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the supplied key is falsy', () => {
		const vnode = createVNode('div', {}, 'k1', undefined);
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('uses the ref from props for non-function types and does not copy it into props', () => {
		const oldRef = {};
		const newRef = {};
		const vnode = createVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = {};
		const newRef = {};
		const vnode = createVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('preserves existing children when no children argument is given', () => {
		const vnode = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('old');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('replaces children with undefined when undefined is passed explicitly as third argument', () => {
		const vnode = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('uses an array of children when more than three arguments are passed', () => {
		const vnode = createVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides a children value given in props', () => {
		const vnode = createVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('works when props is null or undefined', () => {
		const vnode = createVNode('span', { a: 1 }, undefined, undefined);

		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});
});
