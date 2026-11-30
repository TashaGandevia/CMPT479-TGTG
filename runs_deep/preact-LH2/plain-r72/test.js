import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps the type and copies the props', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('b');
		expect(clone.props).not.toBe(vnode.props);
	});

	it('merges new props over existing ones', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'z', extra: 1 }, 'child');

		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(vnode.props.children).toBeUndefined();
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('keeps the original key when no key is given', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses the ref from props for DOM element vnodes', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps existing children when no children argument is passed', () => {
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

	it('overrides children with an explicit undefined third argument', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes priority over children in props', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('works when props is undefined or null', () => {
		const vnode = createElement('span', { id: 'q' });

		expect(cloneElement(vnode, undefined).props.id).toBe('q');
		expect(cloneElement(vnode, null).props.id).toBe('q');
	});
});
