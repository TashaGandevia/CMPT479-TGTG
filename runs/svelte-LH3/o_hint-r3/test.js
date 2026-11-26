// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { child, init_operations } from '../packages/svelte/src/internal/client/dom/operations.js';
import {
	hydrate_node,
	set_hydrate_node,
	set_hydrating
} from '../packages/svelte/src/internal/client/dom/hydration.js';

describe('child', () => {
	beforeAll(() => {
		init_operations();
	});

	afterEach(() => {
		set_hydrating(false);
	});

	it('returns the first child when not hydrating', () => {
		const div = document.createElement('div');
		const span = document.createElement('span');
		const b = document.createElement('b');
		div.appendChild(span);
		div.appendChild(b);

		expect(child(div, false)).toBe(span);
		expect(child(div, true)).toBe(span);
	});

	it('returns null when not hydrating and node has no children', () => {
		const div = document.createElement('div');
		expect(child(div, false)).toBeNull();
		expect(div.childNodes.length).toBe(0);
	});

	it('does not change hydrate_node or the DOM when not hydrating', () => {
		const marker = document.createElement('section');
		set_hydrate_node(marker);
		const div = document.createElement('div');
		div.appendChild(document.createElement('span'));

		child(div, true);

		expect(hydrate_node).toBe(marker);
		expect(div.childNodes.length).toBe(1);
	});

	it('when hydrating, returns first child of hydrate_node and sets hydrate_node to it', () => {
		const div = document.createElement('div');
		const span = document.createElement('span');
		div.appendChild(span);
		div.appendChild(document.createElement('i'));

		set_hydrate_node(div);
		set_hydrating(true);

		const result = child(div, false);

		expect(result).toBe(span);
		expect(hydrate_node).toBe(span);
		expect(div.childNodes.length).toBe(2);
	});

	it('when hydrating, uses hydrate_node (not the argument) to find the child', () => {
		const target = document.createElement('div');
		const inner = document.createElement('em');
		target.appendChild(inner);
		const other = document.createElement('div');
		other.appendChild(document.createElement('strong'));

		set_hydrate_node(target);
		set_hydrating(true);

		expect(child(other, false)).toBe(inner);
		expect(hydrate_node).toBe(inner);
	});

	it('when hydrating an empty element, appends an empty text node and returns it', () => {
		const p = document.createElement('p');

		set_hydrate_node(p);
		set_hydrating(true);

		const result = child(p, false);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(p.childNodes.length).toBe(1);
		expect(p.firstChild).toBe(result);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating an empty element with is_text, appends an empty text node', () => {
		const p = document.createElement('p');

		set_hydrate_node(p);
		set_hydrating(true);

		const result = child(p, true);

		expect(result.nodeType).toBe(3);
		expect(p.childNodes.length).toBe(1);
		expect(p.firstChild).toBe(result);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and a non-text first child, inserts a text node before it', () => {
		const div = document.createElement('div');
		const span = document.createElement('span');
		div.appendChild(span);

		set_hydrate_node(div);
		set_hydrating(true);

		const result = child(div, true);

		expect(result.nodeType).toBe(3);
		expect(result.nodeValue).toBe('');
		expect(div.childNodes.length).toBe(2);
		expect(div.firstChild).toBe(result);
		expect(result.nextSibling).toBe(span);
		expect(hydrate_node).toBe(result);
	});

	it('when hydrating with is_text and a text first child, returns that text node', () => {
		const div = document.createElement('div');
		const text = document.createTextNode('hello');
		div.appendChild(text);

		set_hydrate_node(div);
		set_hydrating(true);

		const result = child(div, true);

		expect(result).toBe(text);
		expect(result.nodeValue).toBe('hello');
		expect(div.childNodes.length).toBe(1);
		expect(hydrate_node).toBe(text);
	});

	it('when hydrating without is_text and a text first child, returns it without inserting', () => {
		const div = document.createElement('div');
		const text = document.createTextNode('abc');
		div.appendChild(text);

		set_hydrate_node(div);
		set_hydrating(true);

		const result = child(div, false);

		expect(result).toBe(text);
		expect(div.childNodes.length).toBe(1);
		expect(hydrate_node).toBe(text);
	});
});
