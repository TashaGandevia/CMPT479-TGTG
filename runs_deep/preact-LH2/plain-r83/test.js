import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('returns a new vnode with a new props object and does not mutate the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(clone).not.toBe(vnode);
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 'x' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe('x');
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('div', { id: 'a' });

		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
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

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref });

		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('passes through an array given as the single children argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1, key: 'x' });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
		expect(clone.key).toBe('x');
	});
});
