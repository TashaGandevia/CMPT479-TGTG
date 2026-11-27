import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
	});

	it('keeps the type of function components', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});

	it('merges and overrides props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: true });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(true);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		const originalProps = vnode.props;
		cloneElement(vnode, { id: 'b', other: 1 });
		expect(vnode.props).toBe(originalProps);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.other).toBeUndefined();
	});

	it('works when props argument is null or undefined', () => {
		const vnode = createElement('div', { id: 'a' });
		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('preserves the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		expect(cloneElement(vnode, {}).key).toBe('k1');
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
	});

	it('preserves the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		expect(cloneElement(vnode, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM elements and does not put it into props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not override the ref for function components; it becomes a prop', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets children as an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of two when two children are passed', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, null, 'a', 'b');
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('passes an array child through unchanged when given as a single argument', () => {
		const vnode = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(vnode, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('explicitly passing undefined children clears them', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'prop' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'prop' });
		expect(clone.props.children).toBe('prop');
	});
});
