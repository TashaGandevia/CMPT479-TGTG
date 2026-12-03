import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 }, 'child');

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props).toEqual({ id: 'b', title: 't', className: 'c' });
	});

	it('preserves key and ref from the original when none are given', () => {
		const ref = () => {};
		const original = { type: 'div', props: {}, key: 'k1', ref };
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const original = { type: 'div', props: {}, key: 'k1', ref: undefined };
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref from props for DOM elements and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		function Comp() {}
		const original = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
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
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('explicit undefined children argument clears children', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works with undefined props', () => {
		const original = createElement('span', { a: 1 });
		const clone = cloneElement(original, undefined);

		expect(clone.props).toEqual({ a: 1 });
		expect(clone.type).toBe('span');
	});

	it('keeps the component type for function components', () => {
		const Comp = vi.fn();
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(Comp).not.toHaveBeenCalled();
	});
});
