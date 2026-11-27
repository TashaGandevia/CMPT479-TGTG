import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' }, 'k', null);
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.key).toBe('k');
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' }, undefined, undefined);
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('handles null props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'k', undefined);
		const clone = cloneElement(vnode, null);
		expect(clone.props).toEqual({ id: 'a' });
		expect(clone.key).toBe('k');
	});

	it('overrides key from props and does not put key in props', () => {
		const vnode = makeVNode('div', { id: 'a' }, 'old', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'old', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('overrides ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps the original ref when no new ref is provided', () => {
		const oldRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('does not treat ref as a ref for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('wraps even two children in an array', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'prop' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'prop' });
		expect(clone.props.children).toBe('prop');
	});

	it('returns a vnode with a fresh internal state (no children rendered yet)', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone._children == null).toBe(true);
		expect(clone._dom == null).toBe(true);
	});
});
