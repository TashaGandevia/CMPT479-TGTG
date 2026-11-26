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

function makeParent(extra = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { name: 'ownerDoc' },
		...extra
	};
}

describe('render', () => {
	let originalRoot;
	let fakeDocElement;

	beforeEach(() => {
		diff.mockReset();
		commitRoot.mockReset();
		originalRoot = options._root;
		options._root = undefined;
		fakeDocElement = makeParent({ name: 'html' });
		vi.stubGlobal('document', { documentElement: fakeDocElement });
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = createElement('div');
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with the expected arguments on first render of an empty parent', () => {
		const parent = makeParent();
		const vnode = createElement('div');
		render(vnode, parent);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull();
		expect(args[6]).toEqual([]);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(args[9]).toEqual([]);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excluded DOM children on first render', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render(createElement('div'), parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('reuses the previous tree as oldVNode on re-render', () => {
		const parent = makeParent();
		render(createElement('div'), parent);
		const firstTree = parent._children;
		firstTree._dom = { name: 'oldDom' };

		const second = createElement('span');
		render(second, parent);

		expect(parent._children).not.toBe(firstTree);
		expect(parent._children.props.children[0]).toBe(second);

		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('ignores the previous tree when hydrating', () => {
		const child = { name: 'child' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		parent._children = { _dom: { name: 'stale' } };

		const vnode = createElement('div');
		vnode._flags = MODE_HYDRATE;
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
	});

	it('uses document.documentElement when rendering into document', () => {
		const vnode = createElement('div');
		render(vnode, document);

		expect(diff.mock.calls[0][0]).toBe(fakeDocElement);
		expect(fakeDocElement._children.props.children[0]).toBe(vnode);
	});

	it('calls options._root with vnode and parentDom if defined', () => {
		const spy = vi.fn();
		options._root = spy;
		const parent = makeParent();
		const vnode = createElement('div');
		render(vnode, parent);

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(vnode, parent);
	});

	it('passes the document-replaced parent to options._root', () => {
		const spy = vi.fn();
		options._root = spy;
		const vnode = createElement('div');
		render(vnode, document);

		expect(spy).toHaveBeenCalledWith(vnode, fakeDocElement);
	});

	it('calls commitRoot after diff with the same queues and new tree', () => {
		const order = [];
		diff.mockImplementation(() => order.push('diff'));
		commitRoot.mockImplementation(() => order.push('commit'));

		const parent = makeParent();
		render(createElement('div'), parent);

		expect(order).toEqual(['diff', 'commit']);
		const dArgs = diff.mock.calls[0];
		const cArgs = commitRoot.mock.calls[0];
		expect(cArgs[0]).toBe(dArgs[6]);
		expect(cArgs[1]).toBe(parent._children);
		expect(cArgs[2]).toBe(dArgs[9]);
	});

	it('lets effects pushed during diff reach commitRoot', () => {
		diff.mockImplementation((p, n, o, c, ns, ex, commitQueue, od, h, refQueue) => {
			commitQueue.push('c1');
			refQueue.push('r1');
		});
		render(createElement('div'), makeParent());

		expect(commitRoot.mock.calls[0][0]).toEqual(['c1']);
		expect(commitRoot.mock.calls[0][2]).toEqual(['r1']);
	});

	it('handles a null vnode (unmounting)', () => {
		const parent = makeParent();
		render(createElement('div'), parent);
		render(null, parent);

		expect(parent._children.props.children).toEqual([null]);
		const args = diff.mock.calls[1];
		expect(args[8]).toBeFalsy();
		expect(args[2]).not.toBe(EMPTY_OBJ);
	});
});
