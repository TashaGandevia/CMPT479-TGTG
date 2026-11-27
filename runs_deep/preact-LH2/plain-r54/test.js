import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('b');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props.id).toBe('a');
		expect('extra' in vnode.props).toBe(false);
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 2 });
		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(2);
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
	});

	it('uses a new key when provided and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, {});
		expect(clone.ref).toBe(ref);
	});

	it('uses a new ref for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('ignores a new ref for function component vnodes', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).not.toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect(clone.props.a).toBe(1);
	});

	it('works when props is undefined or null', () => {
		const vnode = createElement('span', { a: 1 });
		expect(cloneElement(vnode, undefined).props.a).toBe(1);
		expect(cloneElement(vnode, null).props.a).toBe(1);
	});

	it('keeps original children when no children argument is given', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets multiple children arguments as an array', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'from props' }, 'from arg');
		expect(clone.props.children).toBe('from arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'new' });
		expect(clone.props.children).toBe('new');
	});

	it('applies defaultProps for function components when props are undefined', () => {
		const Comp = () => null;
		Comp.defaultProps = { color: 'red' };
		const vnode = createElement(Comp, { color: 'blue' });
		const clone = cloneElement(vnode, { color: undefined });
		expect(clone.props.color).toBe('red');
	});
});
