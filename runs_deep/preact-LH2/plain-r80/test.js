import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and a copied props object', () => {
		const vnode = createElement('div', { id: 'a', className: 'foo' });
		const cloned = cloneElement(vnode);

		expect(cloned).not.toBe(vnode);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(vnode.props);
		expect(cloned.props).toEqual({ id: 'a', className: 'foo' });
	});

	it('merges new props over existing ones without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(cloned.props.id).toBe('b');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('handles null props', () => {
		const vnode = createElement('span', { id: 'x' });
		const cloned = cloneElement(vnode, null);
		expect(cloned.props).toEqual({ id: 'x' });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { id: 'a' });
		expect(cloned.key).toBe('orig');
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { key: 'new' });
		expect(cloned.key).toBe('new');
		expect('key' in cloned.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { key: 0 });
		expect(cloned.key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const cloned = cloneElement(vnode, { id: 'a' });
		expect(cloned.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const cloned = cloneElement(vnode, { ref: newRef });
		expect(cloned.ref).toBe(newRef);
		expect('ref' in cloned.props).toBe(false);
	});

	it('does not override the ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const cloned = cloneElement(vnode, { ref: newRef });
		expect(cloned.ref).toBe(oldRef);
		expect(cloned.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, { id: 'a' });
		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child as-is when one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, 'world');
		expect(cloned.props.children).toBe('world');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children explicitly passed with undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, undefined);
		expect('children' in cloned.props).toBe(true);
		expect(cloned.props.children).toBeUndefined();
	});

	it('does not mutate the original vnode children', () => {
		const vnode = createElement('div', null, 'hello');
		cloneElement(vnode, null, 'x', 'y');
		expect(vnode.props.children).toBe('hello');
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const vnode = createElement(Comp, { a: 1 });
		const cloned = cloneElement(vnode, { b: 2 });
		expect(cloned.type).toBe(Comp);
		expect(cloned.props.a).toBe(1);
		expect(cloned.props.b).toBe(2);
	});
});
