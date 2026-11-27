import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type of the original vnode', () => {
		const vnode = createVNode('div', { id: 'a' }, null, null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
	});

	it('copies props of the original vnode into a new object', () => {
		const vnode = createVNode('div', { id: 'a', title: 't' }, null, null);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createVNode('div', { id: 'a' }, null, null);
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = createVNode('div', { id: 'a', title: 't' }, null, null);
		const clone = cloneElement(vnode, { id: 'b', extra: 42 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 42 });
	});

	it('works when props argument is null or undefined', () => {
		const vnode = createVNode('div', { id: 'a' }, null, null);
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key and ref when not overridden', () => {
		const ref = () => {};
		const vnode = createVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key from props and does not put it in props', () => {
		const vnode = createVNode('div', {}, 'k1', null);
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createVNode('div', {}, 'k1', null);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
		expect(cloneElement(vnode, { key: '' }).key).toBe('k1');
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createVNode('div', {}, null, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createVNode(Comp, {}, null, null);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createVNode('div', { children: 'old' }, null, null);
		const clone = cloneElement(vnode, { id: 'a' });
		expect(clone.props.children).toBe('old');
	});

	it('sets a single child directly (not wrapped in an array)', () => {
		const vnode = createVNode('div', { children: 'old' }, null, null);
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged when only one children argument is given', () => {
		const vnode = createVNode('div', {}, null, null);
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = createVNode('div', {}, null, null);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = createVNode('div', {}, null, null);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'explicit');
		expect(clone.props.children).toBe('explicit');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createVNode('div', { children: 'old' }, null, null);
		const clone = cloneElement(vnode, { children: 'from-props' });
		expect(clone.props.children).toBe('from-props');
	});

	it('explicit undefined children argument clears children', () => {
		const vnode = createVNode('div', { children: 'old' }, null, null);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('returns a fresh vnode with a different original id', () => {
		const vnode = createVNode('div', {}, null, null);
		const clone = cloneElement(vnode);
		expect(clone._original).not.toBe(vnode._original);
	});

	it('does not call vi mocks passed as prop values', () => {
		const fn = vi.fn();
		const vnode = createVNode('button', {}, null, null);
		const clone = cloneElement(vnode, { onClick: fn });
		expect(clone.props.onClick).toBe(fn);
		expect(fn).not.toHaveBeenCalled();
	});
});
