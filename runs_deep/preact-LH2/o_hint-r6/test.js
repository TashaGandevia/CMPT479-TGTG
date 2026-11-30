import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('keeps the type and copies the original props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(null);
	});

	it('returns a new vnode and a new props object', () => {
		const vnode = makeVNode('div', { a: 1 });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 });
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('handles null and undefined props', () => {
		const vnode = makeVNode('div', { a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	describe('key', () => {
		it('uses key from props and does not put it in props', () => {
			const vnode = makeVNode('div', { a: 1 }, 'old');
			const clone = cloneElement(vnode, { key: 'new' });
			expect(clone.key).toBe('new');
			expect(clone.props).toEqual({ a: 1 });
			expect('key' in clone.props).toBe(false);
		});

		it('falls back to original key when none given', () => {
			const vnode = makeVNode('div', {}, 'old');
			expect(cloneElement(vnode, { a: 1 }).key).toBe('old');
		});

		it('falls back to original key when given key is falsy', () => {
			const vnode = makeVNode('div', {}, 'old');
			expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
			expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		});
	});

	describe('ref', () => {
		it('uses ref from props for DOM element types and not in props', () => {
			const oldRef = () => {};
			const newRef = () => {};
			const vnode = makeVNode('div', {}, null, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.ref).toBe(newRef);
			expect('ref' in clone.props).toBe(false);
		});

		it('falls back to original ref when none given', () => {
			const oldRef = () => {};
			const vnode = makeVNode('div', {}, null, oldRef);
			expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
		});

		it('for function component types, ref is kept as a normal prop', () => {
			const Comp = () => null;
			const oldRef = () => {};
			const newRef = () => {};
			const vnode = makeVNode(Comp, {}, null, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.props.ref).toBe(newRef);
			expect(clone.ref).toBe(oldRef);
		});
	});

	describe('children', () => {
		it('preserves existing children when no children argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
		});

		it('preserves children passed via props', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, { children: 'viaProps' });
			expect(clone.props.children).toBe('viaProps');
		});

		it('sets a single child when one children argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, 'new');
			expect(clone.props.children).toBe('new');
		});

		it('sets an array of children when multiple are passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, 'a', 'b', 'c');
			expect(clone.props.children).toEqual(['a', 'b', 'c']);
		});

		it('passes an array as single child unchanged', () => {
			const vnode = makeVNode('div', {});
			const arr = ['x', 'y'];
			const clone = cloneElement(vnode, null, arr);
			expect(clone.props.children).toBe(arr);
		});

		it('explicit undefined children argument overrides existing children', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, undefined);
			expect(clone.props.children).toBeUndefined();
			expect('children' in clone.props).toBe(true);
		});

		it('children argument overrides children in props', () => {
			const vnode = makeVNode('div', {});
			const clone = cloneElement(vnode, { children: 'p' }, 'arg');
			expect(clone.props.children).toBe('arg');
		});
	});
});
