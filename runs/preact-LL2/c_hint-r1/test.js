import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { createElement, Fragment } from '../src/create-element';
import options from '../src/options';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';

function makeParent(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { name: 'ownerDoc' },
		...overrides
	};
}

describe('render', () => {
	let fakeDocElement;
	let originalRoot;

	beforeEach(() => {
		diff.mockReset();
		commitRoot.mockReset();
		fakeDocElement = makeParent({ ownerDocument: { name: 'docElOwner' } });
		vi.stubGlobal('document', { documentElement: fakeDocElement });
		originalRoot = options._root;
		options._root = undefined;
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('wraps the vnode in a Fragment stored on parentDom._children and calls diff', () => {
		const parent = makeParent();
		const vnode = createElement('div', null);

		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes a copy of existing child nodes as excess DOM children on first render', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const childNodes = [a, b];
		const parent = makeParent({ firstChild: a, childNodes });

		render(createElement('div', null), parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(childNodes);
		expect(args[7]).toBe(a);
	});

	it('uses documentElement when parentDom is the document', () => {
		const vnode = createElement('div', null);
		render(vnode, document);

		expect(diff.mock.calls[0][0]).toBe(fakeDocElement);
		expect(fakeDocElement._children.props.children).toEqual([vnode]);
		expect(diff.mock.calls[0][10]).toBe(fakeDocElement.ownerDocument);
	});

	it('calls options._root with the vnode and parentDom when set', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = createElement('span', null);

		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('passes the redirected documentElement to options._root for document', () => {
		options._root = vi.fn();
		const vnode = createElement('span', null);

		render(vnode, document);

		expect(options._root).toHaveBeenCalledWith(vnode, fakeDocElement);
	});

	it('uses the previously rendered tree as oldVNode on re-render', () => {
		const parent = makeParent();
		render(createElement('div', null), parent);
		const firstTree = parent._children;
		firstTree._dom = { name: 'prevDom' };

		render(createElement('p', null), parent);

		expect(parent._children).not.toBe(firstTree);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('ignores previous tree and flags hydration when vnode has MODE_HYDRATE', () => {
		const a = { name: 'a' };
		const parent = makeParent({
			firstChild: a,
			childNodes: [a],
			_children: { _dom: { name: 'old' } }
		});
		const vnode = createElement('div', null);
		vnode._flags = MODE_HYDRATE;

		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([a]);
		expect(args[7]).toBe(a);
		expect(args[8]).toBeTruthy();
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('calls commitRoot after diff with the same queues and the new tree', () => {
		const parent = makeParent();
		const order = [];
		diff.mockImplementation(() => order.push('diff'));
		commitRoot.mockImplementation(() => order.push('commit'));

		render(createElement('div', null), parent);

		expect(order).toEqual(['diff', 'commit']);
		const diffArgs = diff.mock.calls[0];
		const commitArgs = commitRoot.mock.calls[0];
		expect(commitArgs[0]).toBe(diffArgs[6]);
		expect(commitArgs[1]).toBe(parent._children);
		expect(commitArgs[2]).toBe(diffArgs[9]);
	});

	it('uses fresh queues for each render call', () => {
		const parent = makeParent();
		render(createElement('div', null), parent);
		render(createElement('div', null), parent);

		expect(diff.mock.calls[0][6]).not.toBe(diff.mock.calls[1][6]);
		expect(diff.mock.calls[0][9]).not.toBe(diff.mock.calls[1][9]);
	});
});
