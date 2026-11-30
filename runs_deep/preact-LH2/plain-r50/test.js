import { describe, it, expect } from 'vitest';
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

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(original.props.id).toBe('a');
		expect(original.props.className).toBeUndefined();
	});

	it('uses the key from props and does not put it into props', () => {
		const original = createElement('div', { key: 'old', id: 'a' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
		expect(original.key).toBe('old');
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('old');
	});

	it('uses the ref from props for DOM elements and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.ref).toBe(oldRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('passes an array children argument through unchanged when only one is given', () => {
		const original = createElement('div', null, 'hello');
		const arr = ['a', 'b'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children arguments into an array', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('collects exactly two children into an array', () => {
		const original = createElement('div');
		const clone = cloneElement(original, null, 'a', 'b');

		expect(Array.isArray(clone.props.children)).toBe(true);
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('overrides children with undefined when an explicit undefined is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('handles undefined props', () => {
		const original = createElement('span', { id: 'z' });
		const clone = cloneElement(original, undefined);

		expect(clone.props.id).toBe('z');
		expect(clone.type).toBe('span');
	});
});
