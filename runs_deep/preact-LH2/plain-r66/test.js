import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies the original props', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		const originalProps = vnode.props;
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(vnode.props).toBe(originalProps);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', foo: 'bar' });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.foo).toBe('bar');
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
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not treat ref as the vnode ref for function component types', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { id: 'a' });
		const ref = () => {};
		const clone = cloneElement(vnode, { ref });

		expect(clone.ref).toBe(vnode.ref);
		expect(clone.props.ref).toBe(ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child as-is', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('preserves function component types', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
