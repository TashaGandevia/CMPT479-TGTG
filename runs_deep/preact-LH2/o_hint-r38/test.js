import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps the type and copies the props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(vnode.props);
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', title: 't' });

		expect(vnode.props.id).toBe('a');
		expect(vnode.props.title).toBeUndefined();
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(vnode, { id: 'b', lang: 'en' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('x');
		expect(clone.props.lang).toBe('en');
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('div', { id: 'a' });

		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, undefined).props.id).toBe('a');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
	});

	it('uses the key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });

		expect(cloneElement(vnode, { key: 0 }).key).toBe('k1');
		expect(cloneElement(vnode, { key: '' }).key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('uses the ref from props for DOM element vnodes and not in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('sets the ref when the original vnode had none', () => {
		const ref = () => {};
		const vnode = createElement('div', {});
		const clone = cloneElement(vnode, { ref });

		expect(clone.ref).toBe(ref);
	});

	it('treats ref as a normal prop for component (function) vnodes', () => {
		function Comp() {}
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(ref2);
		expect(clone.ref).toBe(ref1);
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

	it('replaces children with an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('uses two children as an array', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, null, 'a', 'b');

		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('explicit undefined children argument overrides existing children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('can clone a vnode with nested vnode children', () => {
		const child = createElement('span', null, 'x');
		const vnode = createElement('div', null, child);
		const clone = cloneElement(vnode, { id: 'p' });

		expect(clone.props.children).toBe(child);
		expect(clone.props.id).toBe('p');
	});
});
