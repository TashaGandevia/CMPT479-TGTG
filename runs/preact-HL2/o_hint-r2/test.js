import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	const style = {
		setProperty: vi.fn()
	};
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular style properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for vendor-prefixed dashed keys too', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-transition': 'none' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'-webkit-transition',
			'none'
		);
	});

	it('sets a regular property to empty string when value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('passes empty string to setProperty for custom property with null value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes empty string to setProperty for custom property with undefined value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears regular properties that are removed from the old style object', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.display = 'block';
		setProperty(dom, 'style', { display: 'block' }, { color: 'red', display: 'block' });
		expect(dom.style.color).toBe('');
		expect(dom.style.display).toBe('block');
	});

	it('clears custom properties that are removed from the old style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'x' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', null, { color: 'red', '--v': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '');
	});

	it('updates a changed value', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: 'green' }, { color: 'red' });
		expect(dom.style.color).toBe('green');
	});

	it('does not touch properties whose values are unchanged', () => {
		const dom = makeDom();
		const setter = vi.fn();
		Object.defineProperty(dom.style, 'color', {
			set: setter,
			get: () => 'red',
			configurable: true
		});
		setProperty(dom, 'style', { color: 'red' }, { color: 'red' });
		expect(setter).not.toHaveBeenCalled();
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('does not re-set unchanged custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--a': '1' }, { '--a': '1' });
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('handles mixed regular and custom properties in one update', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'red', '--size': '10px' },
			{ color: 'blue', '--size': '5px' }
		);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--size', '10px');
	});

	it('resets cssText when old value was a string and applies new object values', () => {
		const dom = makeDom();
		dom.style.cssText = 'color: red;';
		setProperty(dom, 'style', { display: 'none' }, 'color: red;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.display).toBe('none');
	});

	it('sets cssText when value is a string and does not use setStyle', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});
});
