import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('keeps the type and copies props into a new vnode', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');

		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('preserves key and ref of the original when not overridden', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('takes key from props and does not put it in props', () => {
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

	it('takes ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('leaves existing children untouched when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('old');
	});

	it('sets a single child directly when exactly one child argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when the third argument is explicitly undefined', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined props', () => {
		const vnode = makeVNode('span', { a: 1 });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props).toEqual({ a: 1 });
	});
});
