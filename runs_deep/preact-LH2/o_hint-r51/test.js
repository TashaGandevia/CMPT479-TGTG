import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type of the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
	});

	it('returns a new vnode object', () => {
		const vnode = makeVNode('div', { id: 'a' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('copies the original props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('merges new props and overrides existing ones', () => {
		const vnode = makeVNode('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		cloneElement(vnode, { id: 'z', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('handles null and undefined props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	describe('key', () => {
		it('keeps the original key when none is given', () => {
			const vnode = makeVNode('div', {}, 'k1');
			expect(cloneElement(vnode, {}).key).toBe('k1');
		});

		it('overrides the key with the one in props', () => {
			const vnode = makeVNode('div', {}, 'k1');
			const clone = cloneElement(vnode, { key: 'k2' });
			expect(clone.key).toBe('k2');
		});

		it('does not put key in the props', () => {
			const vnode = makeVNode('div', {}, 'k1');
			const clone = cloneElement(vnode, { key: 'k2', id: 'x' });
			expect('key' in clone.props).toBe(false);
			expect(clone.props.id).toBe('x');
		});

		it('falls back to the original key when the new key is falsy', () => {
			const vnode = makeVNode('div', {}, 'k1');
			expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
			expect(cloneElement(vnode, { key: '' }).key).toBe('k1');
		});
	});

	describe('ref', () => {
		it('keeps the original ref when none is given', () => {
			const ref = () => {};
			const vnode = makeVNode('div', {}, undefined, ref);
			expect(cloneElement(vnode, {}).ref).toBe(ref);
		});

		it('overrides the ref for DOM element vnodes', () => {
			const oldRef = () => {};
			const newRef = () => {};
			const vnode = makeVNode('div', {}, undefined, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.ref).toBe(newRef);
			expect('ref' in clone.props).toBe(false);
		});

		it('does not treat ref specially for component (function) vnodes', () => {
			const oldRef = () => {};
			const newRef = () => {};
			function Comp() {}
			const vnode = makeVNode(Comp, {}, undefined, oldRef);
			const clone = cloneElement(vnode, { ref: newRef });
			expect(clone.ref).toBe(oldRef);
			expect(clone.props.ref).toBe(newRef);
		});
	});

	describe('children', () => {
		it('keeps the original children when no children argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, { id: 'a' });
			expect(clone.props.children).toBe('old');
		});

		it('keeps children passed in props when no children argument is passed', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, { children: 'fromProps' });
			expect(clone.props.children).toBe('fromProps');
		});

		it('sets a single child as-is (not wrapped in an array)', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, 'new');
			expect(clone.props.children).toBe('new');
		});

		it('sets multiple children as an array', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, 'a', 'b', 'c');
			expect(clone.props.children).toEqual(['a', 'b', 'c']);
		});

		it('sets two children as an array', () => {
			const vnode = makeVNode('div', {});
			const clone = cloneElement(vnode, null, 'a', 'b');
			expect(clone.props.children).toEqual(['a', 'b']);
		});

		it('passes an array child through unchanged when it is the only child', () => {
			const vnode = makeVNode('div', {});
			const arr = ['a', 'b'];
			const clone = cloneElement(vnode, null, arr);
			expect(clone.props.children).toBe(arr);
		});

		it('overrides children from props when a children argument is given', () => {
			const vnode = makeVNode('div', {});
			const clone = cloneElement(vnode, { children: 'fromProps' }, 'arg');
			expect(clone.props.children).toBe('arg');
		});

		it('explicitly passed undefined children replace existing children', () => {
			const vnode = makeVNode('div', { children: 'old' });
			const clone = cloneElement(vnode, null, undefined);
			expect(clone.props.children).toBeUndefined();
		});
	});
});
