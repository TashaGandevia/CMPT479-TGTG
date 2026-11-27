import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	it('preserves the type and copies the props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', title: 't' });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.title).toBeUndefined();
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('overrides the ref for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not wrap an array passed as the single children argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('handles undefined props', () => {
		const vnode = createElement('span', { id: 'a' });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props.id).toBe('a');
		expect(clone.type).toBe('span');
	});

	it('creates a vnode with a new identity (_original differs) and calls options.vnode', () => {
		const vnode = createElement('div');
		const prev = options.vnode;
		const hook = vi.fn();
		options.vnode = hook;
		try {
			const clone = cloneElement(vnode, { id: 'x' });
			expect(hook).toHaveBeenCalledTimes(1);
			expect(hook).toHaveBeenCalledWith(clone);
			expect(clone._original).not.toBe(vnode._original);
		} finally {
			options.vnode = prev;
		}
	});
});
