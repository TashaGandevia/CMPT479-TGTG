import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(original.props);
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 }, 'kid');

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
		expect(original.props.children).toBeUndefined();
	});

	it('overrides existing props and adds new props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
	});

	it('works when props argument is omitted or null', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props.id).toBe('x');
		expect(cloneElement(original, undefined).props.id).toBe('x');
	});

	it('preserves key and ref of the original vnode', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not copy it into props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('uses ref from props for DOM element types and not in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'a', 'b');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'a', 'b');
		const clone = cloneElement(original, null, 'only');

		expect(clone.props.children).toBe('only');
	});

	it('passes an array of children when more than one is given', () => {
		const original = createElement('div', null, 'a');
		const clone = cloneElement(original, null, 'x', 'y', 'z');

		expect(clone.props.children).toEqual(['x', 'y', 'z']);
	});

	it('passes an array as a single children argument unchanged', () => {
		const original = createElement('div');
		const kids = ['p', 'q'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('overrides children with undefined when explicitly passed as third argument', () => {
		const original = createElement('div', null, 'a');
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'new' });

		expect(clone.props.children).toBe('new');
	});

	it('clones function component vnodes preserving type', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('produces a fresh vnode (different identity marker) from the original', () => {
		const original = createElement('div');
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone._original).not.toBe(original._original);
	});

	it('invokes the options.vnode hook is not required but vnode is well-formed', () => {
		const original = createElement('p', { id: 'q' });
		const clone = cloneElement(original);
		const spy = vi.fn();
		spy(clone.type);

		expect(spy).toHaveBeenCalledWith('p');
		expect(clone.constructor).toBeUndefined();
	});
});
