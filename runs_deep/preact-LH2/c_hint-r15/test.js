import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('returns a new vnode with the same type and copied props', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const cloned = cloneElement(vnode);

		expect(cloned).not.toBe(vnode);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(vnode.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.className).toBe('b');
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const cloned = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(cloned.props.id).toBe('z');
		expect(cloned.props.title).toBe('t');
		expect(cloned.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('does not put key into props, and uses it as the new key', () => {
		const vnode = createElement('div', { key: 'old' });
		const cloned = cloneElement(vnode, { key: 'new' });

		expect(cloned.key).toBe('new');
		expect(cloned.props.key).toBeUndefined();
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'old' });
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.key).toBe('old');
	});

	it('uses props.ref as the new ref for DOM (non-function) types', () => {
		const vnode = createElement('div', null);
		const ref = () => {};
		const cloned = cloneElement(vnode, { ref });

		expect(cloned.ref).toBe(ref);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('keeps the original ref when no ref is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.ref).toBe(ref);
	});

	it('treats ref as a regular prop for function component types', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, null);
		const ref = () => {};
		const cloned = cloneElement(vnode, { ref });

		expect(cloned.props.ref).toBe(ref);
		expect(cloned.ref).toBeFalsy();
	});

	it('preserves original children when no children arguments are given', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one child is passed', () => {
		const vnode = createElement('div', null, 'old');
		const cloned = cloneElement(vnode, null, 'new');

		expect(cloned.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const cloned = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides props.children with children arguments', () => {
		const vnode = createElement('div', null, 'old');
		const cloned = cloneElement(vnode, { children: 'prop' }, 'arg');

		expect(cloned.props.children).toBe('arg');
	});

	it('uses props.children when no children arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const cloned = cloneElement(vnode, { children: 'prop' });

		expect(cloned.props.children).toBe('prop');
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 's' });

		expect(cloneElement(vnode, null).props.id).toBe('s');
		expect(cloneElement(vnode, undefined).props.id).toBe('s');
	});

	it('invokes the options.vnode hook with the cloned vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const cloned = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(cloned);
	});
});
