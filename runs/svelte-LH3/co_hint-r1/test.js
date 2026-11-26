// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import {
	set_hydrating,
	set_hydrate_node,
	hydrate_node
} from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	afterEach(() => {
		set_hydrating(false);
		set_hydrate_node(/** @type {any} */ (undefined));
	});

	it('returns the first child when not hydrating', () => {
		const parent = document.createElement('div');
		const span = document.createElement('span');
		parent.appendChild(span);
		parent.appendChild(document.createElement('b'));

		expect(child(parent, false)).toBe(span);
	});

	it('returns null when not hydrating and node has no children', () => {
		const parent = document.createElement('div');
		expect(child(parent, false)).toBe(null);
		expect(child(parent, true)).toBe(null);
	});

	it('does not change hydrate_node or the DOM when not hydrating', () => {
		const parent = document.createElement('div');
		const other = document.createElement('i');
		set_hydrate_node(other);
		child(parent, true);
		expect(hydrate_node).toBe(other);
		expect(parent.childNodes.length).toBe(0);
	});

	it('when hydrating, returns the first child of hydrate_node and updates hydrate_node', () => {
		const parent = document.createElement('div');
		const span = document.createElement('span');
		parent.appendChild(span);
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, false);

		expect(result).toBe(span);
		expect(hydrate_node).toBe(span);
		expect(parent.childNodes.length).toBe(1);
	});

	it('uses hydrate_node rather than the node argument when hydrating', () => {
		const a = document.createElement('div');
		const b = document.createElement('div');
		const inA = document.createElement('span');
		const inB = document.createElement('em');
		a.appendChild(inA);
		b.appendChild(inB);
		set_hydrating(true);
		set_hydrate_node(b);

		expect(child(a, false)).toBe(inB);
		expect(hydrate_node).toBe(inB);
	});

	it('when hydrating with no child, appends an empty text node and returns it', () => {
		const parent = document.createElement('p');
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, false);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(parent.firstChild).toBe(result);
		expect(parent.childNodes.length).toBe(1);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and no child, appends an empty text node', () => {
		const parent = document.createElement('p');
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, true);

		expect(result.nodeType).toBe(3);
		expect(parent.firstChild).toBe(result);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and first child is not a text node, inserts a new text node before it', () => {
		const parent = document.createElement('div');
		const span = document.createElement('span');
		parent.appendChild(span);
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, true);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(parent.firstChild).toBe(result);
		expect(result.nextSibling).toBe(span);
		expect(parent.childNodes.length).toBe(2);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and first child is a text node, returns that text node', () => {
		const parent = document.createElement('div');
		const text = document.createTextNode('hello');
		parent.appendChild(text);
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, true);

		expect(result).toBe(text);
		expect(result.nodeValue).toBe('hello');
		expect(hydrate_node).toBe(text);
		expect(parent.firstChild).toBe(text);
	});

	it('when hydrating without is_text and first child is a text node, returns it unchanged', () => {
		const parent = document.createElement('div');
		const text = document.createTextNode('hi');
		parent.appendChild(text);
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, false);

		expect(result).toBe(text);
		expect(hydrate_node).toBe(text);
		expect(parent.childNodes.length).toBe(1);
	});

	it('when hydrating without is_text and first child is a comment, does not insert text', () => {
		const parent = document.createElement('div');
		const comment = document.createComment('x');
		parent.appendChild(comment);
		set_hydrating(true);
		set_hydrate_node(parent);

		const result = child(parent, false);

		expect(result).toBe(comment);
		expect(parent.childNodes.length).toBe(1);
		expect(hydrate_node).toBe(comment);
	});
});
