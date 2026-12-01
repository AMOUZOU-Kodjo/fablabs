import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Markdown } from './Markdown.jsx';

it('renders GitHub-flavored Markdown without executing raw HTML', () => {
  const markdown = [
    '# Titre',
    '',
    '**Important** et ~~ancien~~',
    '',
    '| A | B |',
    '| --- | --- |',
    '| 1 | 2 |',
    '',
    '<script>alert("x")</script>',
  ].join('\n');

  const { container } = render(<Markdown>{markdown}</Markdown>);

  expect(screen.getByRole('heading', { level: 1, name: 'Titre' })).toBeTruthy();
  expect(screen.getByText('Important').tagName).toBe('STRONG');
  expect(screen.getByRole('table')).toBeTruthy();
  expect(container.querySelector('script')).toBeNull();
});

it('renders inline LaTeX math', () => {
  const { container } = render(<Markdown>{'$190^\\circ\\text{C}$'}</Markdown>);
  expect(container.querySelector('.katex')).not.toBeNull();
});
