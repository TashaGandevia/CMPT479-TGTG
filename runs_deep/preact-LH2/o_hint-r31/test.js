import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type', () => {
		const vnode = makeVNode('div', { id: 'a' });
		expect(cloneElement(vnode).type).toBe('div');

		const Comp = () => null;
		expect(cloneElement(makeVNode(Comp, {})).type).toBe(Comp);
	});

	it('copies the original props into a new props object', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = makeVNode('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');
		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('works when props argument is null or undefined', () => {
		const vnode = makeVNode('div', { id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, {}).key).toBe('orig');
	});

	it('overrides the key and does not put key in props', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to original key when the new key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = {};
		const vnode = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put ref in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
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

	it('keeps original children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		expect(cloneElement(vnode, { id: 'x' }).props.children).toBe('orig');
		expect(cloneElement(vnode).props.children).toBe('orig');
	});

	it('sets a single child as is when passed as third argument', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const child = { type: 'span' };
		expect(cloneElement(vnode, null, child).props.children).toBe(child);
		expect(cloneElement(vnode, null, 'text').props.children).toBe('text');
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
		expect(Array.isArray(clone.props.children)).toBe(true);
	});

	it('wraps exactly two children in an array', () => {
		const vnode = makeVNode('div', {});
		expect(cloneElement(vnode, null, 'a', 'b').props.children).toEqual([
			'a',
			'b'
		]);
	});

	it('does not unwrap a children array passed as a single argument', () => {
		const vnode = makeVNode('div', {});
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, null, arr).props.children).toBe(arr);
	});

	it('children argument overrides children given in props', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('props.children is used when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicit undefined children argument clears children', () => {
		const vnode = makeVNode('div', { children: 'orig' });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('returns a new vnode object', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
	});

	it('works with vnodes created by createElement', () => {
		const vnode = createElement('div', { id: 'a', key: 'k' }, 'child');
		const clone = cloneElement(vnode, { id: 'b' });
		expect(clone.type).toBe('div');
		expect(clone.key).toBe('k');
		expect(clone.props.id).toBe('b');
		expect(clone.props.children).toBe('child');
		expect(vnode.props.id).toBe('a');
	});
});
