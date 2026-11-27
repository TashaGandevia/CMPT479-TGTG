import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

function makeVNode(overrides = {}) {
	return {
		type: 'div',
		props: { id: 'a', className: 'b' },
		key: 'k1',
		ref: null,
		...overrides
	};
}

describe('cloneElement', () => {
	it('preserves type and copies props from the original vnode', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
	});

	it('returns a new vnode and a new props object', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode();
		const clone = cloneElement(vnode, { id: 'z', title: 't' });
		expect(clone.props).toEqual({ id: 'z', className: 'b', title: 't' });
		expect(vnode.props).toEqual({ id: 'a', className: 'b' });
	});

	it('keeps the original key when no key is provided', () => {
		const clone = cloneElement(makeVNode(), { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
		const clone = cloneElement(makeVNode(), { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const clone = cloneElement(makeVNode(), { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when no ref is provided', () => {
		const ref = () => {};
		const clone = cloneElement(makeVNode({ ref }), {});
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const clone = cloneElement(makeVNode({ ref: oldRef }), { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const vnode = makeVNode({ type: Comp, ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode({ props: { id: 'a', children: 'orig' } });
		const clone = cloneElement(vnode, { id: 'b' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const vnode = makeVNode({ props: { children: 'orig' } });
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('does not wrap an array passed as a single children argument', () => {
		const kids = ['a', 'b'];
		const clone = cloneElement(makeVNode(), null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('sets children to an array when multiple children arguments are given', () => {
		const clone = cloneElement(makeVNode(), null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of two when two children are given', () => {
		const clone = cloneElement(makeVNode(), null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = makeVNode({ props: { children: 'orig' } });
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over props.children', () => {
		const clone = cloneElement(makeVNode(), { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const clone = cloneElement(makeVNode(), { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('handles null/undefined props', () => {
		expect(cloneElement(makeVNode(), null).props).toEqual({
			id: 'a',
			className: 'b'
		});
		expect(cloneElement(makeVNode(), undefined).props).toEqual({
			id: 'a',
			className: 'b'
		});
	});

	it('works with vnodes created via createElement', () => {
		const ref = () => {};
		const vnode = createElement('span', { key: 'q', ref, id: 'x' }, 'hello');
		const clone = cloneElement(vnode, { id: 'y' });
		expect(clone.type).toBe('span');
		expect(clone.key).toBe('q');
		expect(clone.ref).toBe(ref);
		expect(clone.props.id).toBe('y');
		expect(clone.props.children).toBe('hello');
	});
});
