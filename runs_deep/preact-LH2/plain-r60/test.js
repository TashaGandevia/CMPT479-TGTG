import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies type and props of the original vnode into a new vnode', () => {
		const original = createElement('div', { id: 'a', class: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.class).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it into props', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
		expect(original.key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('overrides ref from props for DOM elements and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect(original.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const newRef = () => {};
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const original = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
		expect(original.props.children).toBe('hello');
	});

	it('sets multiple children arguments as an array', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed as third argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div', null);
		const clone = cloneElement(original, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('handles null props', () => {
		const original = createElement('div', { id: 'a' });
		const clone = cloneElement(original, null);

		expect(clone.props.id).toBe('a');
	});
});
