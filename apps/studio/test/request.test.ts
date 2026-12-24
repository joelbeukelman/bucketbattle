import { expect, it } from 'vitest';
import { changes, editsPrompt, requestLink } from '../src/shared/request';

it('lists only what changed', () => {
  const from = { name: 'A', body: { height: 1.6, build: 1 }, colors: ['#111111', '#222222'], price: 30 };
  const to = { name: 'A', body: { height: 1.7, build: 1 }, colors: ['#111111', '#333333'], width: 0.9 };
  expect(changes(from, to)).toEqual(['body.height: 1.6 -> 1.7', 'colors.1: "#222222" -> "#333333"', 'price: 30 -> not set', 'width: not set -> 0.9']);
  expect(changes([1], [1, 2], 'list')).toEqual(['list: [1] -> [1,2]']);
});

it('opens Claude Code on the repo with the edits filled in', () => {
  const prompt = editsPrompt([{ kind: 'sticks', id: 'dragon', from: { price: 150 }, to: { price: 120 } }]);
  const { href, fits } = requestLink(prompt);
  const url = new URL(href);
  expect(fits).toBe(true);
  expect(url.origin + url.pathname).toBe('https://claude.ai/code');
  expect(url.searchParams.get('repositories')).toBe('joelbeukelman/bucketbattle');
  expect(url.searchParams.get('prompt')).toContain('"dragon" in assets/data/sticks.json:\n- price: 150 -> 120');
});

it('keeps a link that would be too long short', () => {
  const { href, fits } = requestLink('é'.repeat(5000));
  expect(fits).toBe(false);
  expect(href).not.toContain('prompt=');
});
