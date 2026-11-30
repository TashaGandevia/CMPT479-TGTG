import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies props of the original vnode and keeps its type', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original);

		expect(cloned.type).toBe('div');
		expect(cloned.props).toEqual({ id: 'a', title: 't' });
		expect(cloned).not.toBe(original);
		expect(cloned.props).not.toBe(original.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original, { id: 'b', className: 'c' });

		expect(cloned.props).toEqual({ id: 'b', title: 't', className: 'c' });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('does not put key into props, and uses the new key', () => {
		const original = createElement('div', { id: 'a', key: 'old' });
		const cloned = cloneElement(original, { key: 'new' });

		expect(cloned.key).toBe('new');
		expect(cloned.props.key).toBeUndefined();
		expect(original.key).toBe('old');
	});

	it('keeps the original key when no key is given', () => {
		const original = createElement('div', { key: 'old' });
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'old' });

		expect(cloneElement(original, { key: 0 }).key).toBe('old');
		expect(cloneElement(original, { key: '' }).key).toBe('old');
	});

	it('uses a new ref for DOM element vnodes and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect(cloned.props.ref).toBeUndefined();
		expect(original.ref).toBe(oldRef);
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.ref).toBe(oldRef);
	});

	it('leaves ref undefined when neither vnode nor props has one', () => {
		const original = createElement('div', {});
		const cloned = cloneElement(original, {});

		expect(cloned.ref == null).toBe(true);
		expect(cloned.key == null).toBe(true);
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.type).toBe(Comp);
		expect(cloned.ref).toBe(oldRef);
		expect(cloned.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one child is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'world');

		expect(cloned.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets children as an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged when given as a single argument', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const cloned = cloneElement(original, null, kids);

		expect(cloned.props.children).toBe(kids);
	});

	it('overrides children passed in props with the children argument', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(cloned.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' });

		expect(cloned.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, undefined);

		expect(cloned.props.children).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 'a' });

		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('clones function component vnodes', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const cloned = cloneElement(original, { b: 2 });

		expect(cloned.type).toBe(Comp);
		expect(cloned.props).toEqual({ a: 1, b: 2 });
	});
});
