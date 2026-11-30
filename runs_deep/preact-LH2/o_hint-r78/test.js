import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return {
		type,
		props: props || {},
		key,
		ref
	};
}

describe('cloneElement', () => {
	it('preserves the type and copies the props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('returns a new vnode with a new props object', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode, {});
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(3);
		expect(clone.props.c).toBe(4);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, z: 9 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('works when props is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode).props.a).toBe(1);
		expect(cloneElement(vnode, null).props.a).toBe(1);
	});

	describe('key', () => {
		it('keeps the original key when none is given', () => {
			const vnode = makeVNode('div', {}, 'orig');
			expect(cloneElement(vnode, {}).key).toBe('orig');
		});

		it('uses the key from props and does not put it in props', () => {
			const vnode = makeVNode('div', {}, 'orig');
			const clone = cloneElement(vnode, { key: 'new' });
			expect(clone.key).toBe('new');
			expect('key' in clone.props).toBe(false);
		});

		it('falls back to the original key if the new key is falsy', () => {
			const vnode = makeVNode('div', {}, 'orig');
			expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		});
	});

	describe('ref', () => {
		it('keeps the original ref when none is given', () => {
			const ref = () => {};
			const vnode = makeVNode('div', {}, undefined, ref);
			expect(cloneElement(vnode, {}).ref).toBe(ref);
		});

		it('uses the ref from props for DOM elements and does not put it in props', () => {
			const oldRef = () => {};
			const newRef = () => {};
			const vnode = makeVNode('div', {}, undefined, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.ref).toBe(newRef);
			expect('ref' in clone.props).toBe(false);
		});

		it('does not treat ref as a vnode ref for function components, copying it into props', () => {
			const Comp = () => null;
			const oldRef = () => {};
			const newRef = () => {};
			const vnode = makeVNode(Comp, {}, undefined, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.ref).toBe(oldRef);
			expect(clone.props.ref).toBe(newRef);
		});
	});

	describe('children', () => {
		it('keeps the original children when no children argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
		});

		it('sets a single child when exactly one is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			expect(cloneElement(vnode, null, 'new').props.children).toBe('new');
		});

		it('does not wrap an array passed as the single child', () => {
			const vnode = makeVNode('div', {});
			const arr = ['a', 'b'];
			expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
		});

		it('sets an array of children when multiple are passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, 'a', 'b', 'c');
			expect(clone.props.children).toEqual(['a', 'b', 'c']);
		});

		it('overrides children passed in props with the children arguments', () => {
			const vnode = makeVNode('div', {});
			const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
			expect(clone.props.children).toBe('fromArg');
		});

		it('sets children to undefined when an explicit undefined third argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, undefined);
			expect(clone.props.children).toBeUndefined();
		});

		it('uses children from props when no children arguments are given', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, { children: 'prop' });
			expect(clone.props.children).toBe('prop');
		});
	});
});
