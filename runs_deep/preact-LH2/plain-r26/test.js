import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('merges new props and overrides existing ones', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const original = createElement('div', { id: 'a' });
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('keeps the original key when no key is provided', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('orig');
	});

	it('overrides the key and does not copy it into props', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original ref when no ref is provided', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		function Comp() {
			return null;
		}
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child when one is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('uses an array of children when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one child argument is given', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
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
		const original = createElement('div', null, 'orig');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
