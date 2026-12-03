import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NotFoundPage } from '@/pages/NotFoundPage';

describe('NotFoundPage', () => {
  it('renders <main id="main-content">, 404 heading, and Back to All Courses link to /', () => {
    render(
      <MemoryRouter initialEntries={['/missing-page']}>
        <Routes>
          <Route path="/" element={<div>Catalog Home</div>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    );

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(main).toHaveClass('bg-[var(--surface-canvas)]');

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading.textContent).toMatch(/404|Not Found/i);

    const link = screen.getByRole('link', { name: 'Back to All Courses' });
    expect(link).toHaveAttribute('href', '/');
    expect(link).toHaveClass('bg-[var(--solid-bg)]', 'text-[var(--solid-text)]');
  });
});
