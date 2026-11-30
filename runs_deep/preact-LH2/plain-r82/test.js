import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props into a new vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(vnode.props);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges new props over existing ones', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'z', other: true });

		expect(vnode.props.id).toBe('a');
		expect('other' in vnode.props).toBe(false);
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'a' });

		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('keeps the original key and ref when not overridden', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('does not put key or ref into the props', () => {
		const ref = () => {};
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { key: 'k', ref });

		expect('key' in clone.props).toBe(false);
		expect('ref' in clone.props).toBe(false);
	});

	it('overrides key from props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });

		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a vnode ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const child = createElement('span');
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array through as-is when given as the single children argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('overrides children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('explicit undefined children argument clears children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component vnodes and preserves the type', () => {
		const Comp = vi.fn(() => null);
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
		expect(Comp).not.toHaveBeenCalled();
	});
});
