import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');

		expect(original.props.id).toBe('a');
		expect(original.props.className).toBeUndefined();
	});

	it('preserves key and ref of the original when not overridden', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not copy it into props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
		expect(original.key).toBe('k1');
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('overrides ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect(original.ref).toBe(oldRef);
	});

	it('does not treat ref as a vnode ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children when explicitly passed as undefined third argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is passed', () => {
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('works with function component types', () => {
		const Comp = vi.fn(() => null);
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
		expect(Comp).not.toHaveBeenCalled();
	});

	it('handles undefined and null props', () => {
		const original = createElement('span', { id: 'q' });

		expect(cloneElement(original, undefined).props.id).toBe('q');
		expect(cloneElement(original, null).props.id).toBe('q');
	});
});
