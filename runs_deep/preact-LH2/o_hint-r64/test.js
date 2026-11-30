import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type', () => {
		const vnode = makeVNode('div', { a: 1 }, undefined, undefined);
		expect(cloneElement(vnode).type).toBe('div');

		const Comp = () => null;
		expect(cloneElement(makeVNode(Comp, {}, undefined, undefined)).type).toBe(
			Comp
		);
	});

	it('copies the original props into a new object', () => {
		const vnode = makeVNode('div', { a: 1, b: 'x' }, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone.props).toEqual({ a: 1, b: 'x' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { a: 1 }, undefined, undefined);
		cloneElement(vnode, { a: 2, c: 3 }, 'child');
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 20, c: 30 });
		expect(clone.props).toEqual({ a: 1, b: 20, c: 30 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = makeVNode('div', { a: 1 }, undefined, undefined);
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('keeps the original key when none is given', () => {
		const vnode = makeVNode('div', {}, 'k1', undefined);
		expect(cloneElement(vnode, {}).key).toBe('k1');
	});

	it('overrides the key from props and does not put it in props', () => {
		const vnode = makeVNode('div', {}, 'k1', undefined);
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'k1', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
		expect(cloneElement(vnode, { key: '' }).key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for non-function types and removes it from props', () => {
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
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		expect(cloneElement(vnode).props.children).toBe('old');
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child directly (not wrapped in an array)', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets an array passed as the single children argument as-is', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('returns a new vnode object', () => {
		const vnode = makeVNode('div', {}, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
	});
});
