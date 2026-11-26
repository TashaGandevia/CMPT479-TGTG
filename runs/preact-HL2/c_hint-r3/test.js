import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initial = {}) {
	return {
		style: Object.assign({ setProperty: vi.fn() }, initial)
	};
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses setProperty for vendor-style keys starting with "-"', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-foo': 'bar' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('-webkit-foo', 'bar');
	});

	it('passes falsy-but-not-null values through for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--zero': 0 }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--zero', 0);
	});

	it('sets a regular property to empty string when value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when value is undefined', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a custom property to empty string when value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('sets a custom property to empty string when value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears regular properties removed from the new style object', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', {}, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears custom properties removed from the new style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--x': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red', '--x': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('does not touch properties whose value is unchanged', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: 'red', '--x': '1' }, { color: 'red', '--x': '1' });
		expect(dom.style.setProperty).not.toHaveBeenCalled();
		expect(dom.style.color).toBe('red');
	});

	it('updates changed values and handles mixed regular and custom keys', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(
			dom,
			'style',
			{ color: 'green', '--x': '2', background: 'blue' },
			{ color: 'red', '--x': '1' }
		);
		expect(dom.style.color).toBe('green');
		expect(dom.style.background).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '2');
	});

	it('assigns non-dimensional numeric values like opacity unchanged', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { opacity: 0.5 }, undefined);
		expect(dom.style.opacity).toBe(0.5);
	});

	it('does not use setStyle when value is a string (sets cssText)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red', undefined);
		expect(dom.style.cssText).toBe('color: red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText then applies object styles when old value was a string', () => {
		const dom = makeDom();
		dom.style.cssText = 'color: red';
		setProperty(dom, 'style', { '--y': 'z', margin: '1px' }, 'color: red');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--y', 'z');
		expect(dom.style.margin).toBe('1px');
	});
});
