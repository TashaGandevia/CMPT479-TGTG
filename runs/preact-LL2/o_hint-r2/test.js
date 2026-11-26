import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '../src/render.js';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment } from '../src/create-element';
import options from '../src/options';
import { diff, commitRoot } from '../src/diff/index';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

function makeParent(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { fake: 'ownerDocument' },
		...overrides
	};
}

describe('render', () => {
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockReset();
		commitRoot.mockReset();
		fakeDocument = { documentElement: makeParent({ tag: 'html' }) };
		vi.stubGlobal('document', fakeDocument);
		originalRoot = options._root;
		delete options._root;
	});

	afterEach(() => {
		if (originalRoot) options._root = originalRoot;
		else delete options._root;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment vnode wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeTruthy();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with expected arguments on first render of an empty parent', () => {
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
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[6]).toHaveLength(0);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excess DOM nodes on first render', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('uses the previous tree as oldVNode when rendering again', () => {
		const parent = makeParent();
		const dom = { name: 'rendered' };
		diff.mockImplementation((p, newVNode) => {
			newVNode._dom = dom;
		});

		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;

		render({ type: 'span', props: {} }, parent);
		const args = diff.mock.calls[1];

		expect(args[1]).toBe(parent._children);
		expect(args[1]).not.toBe(firstTree);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(dom);
	});

	it('does not reuse old tree and flags hydration when vnode has MODE_HYDRATE', () => {
		const child = { name: 'existing' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		parent._children = { type: Fragment, _dom: { old: true } };

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[8]).toBeTruthy();
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
	});

	it('replaces document with document.documentElement', () => {
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		const args = diff.mock.calls[0];
		expect(args[0]).toBe(fakeDocument.documentElement);
		expect(fakeDocument.documentElement._children).toBe(args[1]);
		expect(fakeDocument._children).toBeUndefined();
	});

	it('invokes options._root with vnode and parentDom', () => {
		const spy = vi.fn();
		options._root = spy;
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls options._root with documentElement when given document', () => {
		const spy = vi.fn();
		options._root = spy;
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(spy).toHaveBeenCalledWith(vnode, fakeDocument.documentElement);
	});

	it('calls commitRoot with the same queues passed to diff', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		const diffArgs = diff.mock.calls[0];
		expect(commitQueue).toBe(diffArgs[6]);
		expect(refQueue).toBe(diffArgs[9]);
		expect(root).toBe(parent._children);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementation(() => order.push('diff'));
		commitRoot.mockImplementation(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		render(null, parent);

		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(diff.mock.calls[0][2]).toBe(EMPTY_OBJ);
	});

	it('passes the parent namespaceURI to diff', () => {
		const parent = makeParent({ namespaceURI: 'http://www.w3.org/2000/svg' });
		render({ type: 'g', props: {} }, parent);
		expect(diff.mock.calls[0][4]).toBe('http://www.w3.org/2000/svg');
	});
});
