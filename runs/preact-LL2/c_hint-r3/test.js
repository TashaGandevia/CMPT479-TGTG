import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { Fragment } from '../src/create-element';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import options from '../src/options';

function makeParent(extra = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { id: 'ownerDoc' },
		...extra
	};
}

describe('render', () => {
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		fakeDocument = {
			documentElement: makeParent({ tag: 'html' })
		};
		vi.stubGlobal('document', fakeDocument);
		originalRoot = options._root;
		delete options._root;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		if (originalRoot) options._root = originalRoot;
		else delete options._root;
	});

	it('wraps the vnode in a Fragment stored on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
	});

	it('calls diff once with the expected arguments for a first render into an empty parent', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull(); // no excess DOM children
		expect(Array.isArray(args[6])).toBe(true); // commitQueue
		expect(args[7]).toBe(null); // firstChild
		expect(args[8]).toBeFalsy(); // not hydrating
		expect(Array.isArray(args[9])).toBe(true); // refQueue
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excess DOM children on first render', () => {
		const child1 = { id: 1 };
		const child2 = { id: 2 };
		const parent = makeParent({
			firstChild: child1,
			childNodes: [child1, child2]
		});
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([child1, child2]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(child1);
	});

	it('reuses the previous tree on subsequent renders', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;
		firstTree._dom = { id: 'oldDom' };

		render({ type: 'span', props: {} }, parent);

		expect(parent._children).not.toBe(firstTree);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('ignores the previous tree and sets the hydrating flag in hydrate mode', () => {
		const child = { id: 'c' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		const previous = { _dom: { id: 'prev' } };
		parent._children = previous;

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
	});

	it('does not treat a null vnode as hydrating', () => {
		const parent = makeParent();
		render(null, parent);

		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('uses document.documentElement when rendering into document', () => {
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(fakeDocument._children).toBeUndefined();
		expect(fakeDocument.documentElement._children).toBeDefined();
		expect(diff.mock.calls[0][0]).toBe(fakeDocument.documentElement);
	});

	it('calls options._root with the vnode and parent when defined', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls options._root with documentElement when rendering to document', () => {
		options._root = vi.fn();
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(options._root).toHaveBeenCalledWith(
			vnode,
			fakeDocument.documentElement
		);
	});

	it('commits the root with the same queues given to diff', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const diffArgs = diff.mock.calls[0];
		const commitArgs = commitRoot.mock.calls[0];
		expect(commitArgs[0]).toBe(diffArgs[6]);
		expect(commitArgs[1]).toBe(parent._children);
		expect(commitArgs[2]).toBe(diffArgs[9]);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});
});
