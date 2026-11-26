import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = Object.assign({}, initialStyle);
	style.setProperty = vi.fn();
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular style properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', backgroundColor: 'blue' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.backgroundColor).toBe('blue');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'green' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'green');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses setProperty for vendor-prefixed dash keys too', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-thing': 'x' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('-webkit-thing', 'x');
	});

	it('sets a regular property to empty string when the value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when the value is undefined', () => {
		const dom = makeDom({ color: 'red' });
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

	it('clears regular properties removed from the old style object', () => {
		const dom = makeDom({ color: 'red', margin: '4px' });
		setProperty(dom, 'style', { color: 'red' }, { color: 'red', margin: '4px' });
		expect(dom.style.margin).toBe('');
		expect(dom.style.color).toBe('red');
	});

	it('clears custom properties removed from the old style object via setProperty', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'yes' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red', '--v': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '');
	});

	it('does not touch properties whose value did not change', () => {
		const dom = makeDom({ color: 'red' });
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: 'red', '--a': '1' }, { color: 'red', '--a': '1' });
		expect(dom.style.setProperty).not.toHaveBeenCalled();
		expect(dom.style.color).toBe('red');
	});

	it('updates only changed properties', () => {
		const dom = makeDom({ color: 'red', margin: '1px' });
		setProperty(
			dom,
			'style',
			{ color: 'blue', margin: '1px' },
			{ color: 'red', margin: '1px' }
		);
		expect(dom.style.color).toBe('blue');
		expect(dom.style.margin).toBe('1px');
	});

	it('does not use setStyle for string style values (uses cssText)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old style was a string and applies new object styles', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', '--k': 'v' }, 'color: blue;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--k', 'v');
	});
});
