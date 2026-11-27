import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original);

		expect(cloned).not.toBe(original);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.title).toBe('t');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original, { id: 'b', className: 'c' });

		expect(cloned.props.id).toBe('b');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.className).toBe('c');

		expect(original.props.id).toBe('a');
		expect(original.props.className).toBeUndefined();
	});

	it('preserves the original key and ref when none are given', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.key).toBe('k1');
		expect(cloned.ref).toBe(ref);
	});

	it('overrides the key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 'k2' });

		expect(cloned.key).toBe('k2');
		expect(cloned.props.key).toBeUndefined();
	});

	it('overrides the ref from props for DOM elements and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('does not treat ref as a vnode ref for function component types', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const newRef = () => {};
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref == null).toBe(true);
		expect(cloned.props.ref).toBe(newRef);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		const cloned = cloneElement(original, { key: 0 });

		expect(cloned.key).toBe('orig');
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'world');

		expect(cloned.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an explicit array child through unchanged', () => {
		const original = createElement('div');
		const kids = ['x', 'y'];
		const cloned = cloneElement(original, null, kids);

		expect(cloned.props.children).toBe(kids);
	});

	it('overrides children when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, undefined);

		expect(cloned.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const cloned = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(cloned.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' });

		expect(cloned.props.children).toBe('fromProps');
	});

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 'q' });

		expect(cloneElement(original, null).props.id).toBe('q');
		expect(cloneElement(original, undefined).props.id).toBe('q');
		expect(cloneElement(original).type).toBe('span');
	});

	it('preserves function component types', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const cloned = cloneElement(original, { b: 2 });

		expect(cloned.type).toBe(Comp);
		expect(cloned.props.a).toBe(1);
		expect(cloned.props.b).toBe(2);
	});
});
