import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original);

		expect(cloned.type).toBe('div');
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned).not.toBe(original);
	});

	it('overrides and adds props without changing the original vnode', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original, { id: 'b', extra: 1 });

		expect(cloned.props.id).toBe('b');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('handles null/undefined props', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props.id).toBe('x');
		expect(cloneElement(original, undefined).props.id).toBe('x');
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const cloned = cloneElement(original, { id: 'z' });

		expect(cloned.key).toBe('k1');
		expect(cloned.ref).toBe(ref);
	});

	it('overrides the key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 'k2' });

		expect(cloned.key).toBe('k2');
		expect(cloned.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 0 });

		expect(cloned.key).toBe('k1');
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.props.ref).toBe(newRef);
		expect(cloned.ref).toBe(oldRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'a' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'bye');

		expect(cloned.props.children).toBe('bye');
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array of children through unchanged when given as a single argument', () => {
		const original = createElement('div');
		const arr = ['a', 'b'];
		const cloned = cloneElement(original, null, arr);

		expect(cloned.props.children).toBe(arr);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, undefined);

		expect(cloned.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div');
		const cloned = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(cloned.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' });

		expect(cloned.props.children).toBe('fromProps');
	});
});
