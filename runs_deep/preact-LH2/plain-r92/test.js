import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.props).not.toBe(original.props);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props.id).toBe('x');
		expect(cloneElement(original, undefined).props.id).toBe('x');
	});

	it('preserves the original key and ref when none are given', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key from props and does not put it in props', () => {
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

	it('overrides the ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
		expect(original.props.children).toBe('old');
	});

	it('sets children as an array when multiple children are passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged for a single children argument', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('overrides children given in props when children argument is passed', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});
});
