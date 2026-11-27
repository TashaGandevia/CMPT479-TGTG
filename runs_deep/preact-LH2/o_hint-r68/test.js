import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const vnode = makeVNode('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('preserves key and ref of the original vnode when none are given', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(vnode, {});

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = makeVNode('div', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('takes key from props and does not copy it into props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('takes ref from props for DOM element types and does not copy it into props', () => {
		const ref = () => {};
		const vnode = makeVNode('div', {}, null, () => {});
		const clone = cloneElement(vnode, { ref });

		expect(clone.ref).toBe(ref);
		expect('ref' in clone.props).toBe(false);
	});

	it('keeps ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const ref = () => {};
		const origRef = () => {};
		const vnode = makeVNode(Comp, {}, undefined, origRef);
		const clone = cloneElement(vnode, { ref });

		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(origRef);
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = makeVNode('div', {}, 'orig');
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('falls back to the original ref when the provided ref is falsy', () => {
		const origRef = () => {};
		const vnode = makeVNode('div', {}, undefined, origRef);
		const clone = cloneElement(vnode, { ref: null });

		expect(clone.ref).toBe(origRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const child = makeVNode('span', {});
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = makeVNode('div', {});
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, { children: 'new' });

		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed undefined as third arg', () => {
		const vnode = makeVNode('div', { children: 'old' });
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('handles null props', () => {
		const vnode = makeVNode('div', { a: 1 }, 'k');
		const clone = cloneElement(vnode, null);

		expect(clone.props).toEqual({ a: 1 });
		expect(clone.key).toBe('k');
	});
});
