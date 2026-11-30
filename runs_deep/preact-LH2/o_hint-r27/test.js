import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('merges new props and overrides existing ones', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode or its props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'z', extra: 1 }, 'child');

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
		expect(original.props.children).toBeUndefined();
	});

	it('preserves key and ref from the original vnode when not overridden', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not place it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref from props for DOM element types and does not place it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps the original ref for function component types even when ref is passed', () => {
		const Comp = () => null;
		const origRef = () => {};
		const original = createElement(Comp, { ref: origRef });
		const clone = cloneElement(original, { ref: () => {} });

		expect(clone.ref).toBe(origRef);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('keeps original children when no children argument is given', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly (not wrapped in an array)', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('sets children to an array when multiple children are provided', () => {
		const original = createElement('div');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined if explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children passed as an array argument are kept as that array', () => {
		const original = createElement('div');
		const kids = ['x', 'y'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('children argument overrides children given in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('handles undefined/null props', () => {
		const original = createElement('span', { a: 1 });

		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
	});

	it('works with function component types', () => {
		const Comp = vi.fn();
		const original = createElement(Comp, { foo: 'bar' });
		const clone = cloneElement(original, { baz: 1 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.foo).toBe('bar');
		expect(clone.props.baz).toBe(1);
		expect(Comp).not.toHaveBeenCalled();
	});

	it('creates a vnode with a fresh identity (_original differs from the source)', () => {
		const original = createElement('div');
		const clone = cloneElement(original);

		expect(clone._original).not.toBe(original._original);
	});
});
