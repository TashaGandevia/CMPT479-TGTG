import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const cloned = cloneElement(original);

		expect(cloned).not.toBe(original);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.className).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(original, { id: 'b', extra: 1 });

		expect(cloned.props.id).toBe('b');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('preserves key and ref of the original when not overridden', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k', ref });
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.key).toBe('k');
		expect(cloned.ref).toBe(ref);
	});

	it('uses key from props and does not copy it into props', () => {
		const original = createElement('div', { key: 'old' });
		const cloned = cloneElement(original, { key: 'new' });

		expect(cloned.key).toBe('new');
		expect(cloned.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		const cloned = cloneElement(original, { key: 0 });

		expect(cloned.key).toBe('old');
	});

	it('uses ref from props for DOM element types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const cloned = cloneElement(original, { ref: newRef });

		expect(cloned.ref).toBe(oldRef);
		expect(cloned.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'world');

		expect(cloned.props.children).toBe('world');
	});

	it('sets children as an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const original = createElement('div');
		const cloned = cloneElement(original, { children: 'fromProps' }, 'explicit');

		expect(cloned.props.children).toBe('explicit');
	});

	it('uses children from props when no children arguments are given', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, { children: 'fromProps' });

		expect(cloned.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'old');
		const cloned = cloneElement(original, null, undefined);

		expect(cloned.props.children).toBeUndefined();
	});

	it('works with null props', () => {
		const original = createElement('span', { id: 'q' });
		const cloned = cloneElement(original, null);

		expect(cloned.type).toBe('span');
		expect(cloned.props.id).toBe('q');
	});
});
