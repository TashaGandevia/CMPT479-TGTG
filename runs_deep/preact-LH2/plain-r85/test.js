import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('returns a new vnode and a new props object without mutating the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
	});

	it('uses a new key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('uses a new ref for DOM element vnodes and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref });

		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when several children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed as the third argument', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('prefers the children argument over props.children', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('works with null props', () => {
		const vnode = createElement('span', { id: 's' });
		const clone = cloneElement(vnode, null);

		expect(clone.type).toBe('span');
		expect(clone.props).toEqual({ id: 's' });
	});
});
