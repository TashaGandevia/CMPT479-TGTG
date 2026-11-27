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

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'x' });

		expect(clone.props).toEqual({ id: 'b', title: 't', className: 'x' });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null/undefined props', () => {
		const original = createElement('span', { id: 'a' });
		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key and ref when none are supplied', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses a new key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
		expect(original.key).toBe('k1');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('uses a new ref from props for DOM element vnodes', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect(original.ref).toBe(oldRef);
	});

	it('ignores a new ref for function component vnodes', () => {
		function Comp() {
			return null;
		}
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');
		expect(clone.props.children).toBe('new');
		expect(original.props.children).toBe('old');
	});

	it('passes an array child through unchanged for a single children arg', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children arguments into an array', () => {
		const original = createElement('div');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children passed in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('explicit undefined children argument clears children', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('applies defaultProps of function components for undefined props', () => {
		function Comp() {
			return null;
		}
		Comp.defaultProps = { color: 'red' };
		const original = createElement(Comp, { size: 1 });
		const clone = cloneElement(original, { size: 2 });

		expect(clone.props).toEqual({ size: 2, color: 'red' });
	});
});
