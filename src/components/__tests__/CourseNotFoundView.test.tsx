import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { CourseNotFoundView } from '@/components/CourseNotFoundView';

describe('CourseNotFoundView', () => {
  it('renders default Course Not Found view with slug and Back to All Courses link', () => {
    render(
      <MemoryRouter>
        <CourseNotFoundView slug="cs101" />
      </MemoryRouter>
    );

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('heading', { level: 1, name: 'Course Not Found' })).toBeInTheDocument();
    expect(screen.getByText('cs101')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to All Courses' })).toHaveAttribute('href', '/');
  });

  it('supports custom title, description, ctaLabel, and ctaTo', () => {
    render(
      <MemoryRouter>
        <CourseNotFoundView
          title="Custom Title"
          description="Custom description"
          ctaLabel="Return Home"
          ctaTo="/home"
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Custom Title' })).toBeInTheDocument();
    expect(screen.getByText('Custom description')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return Home' })).toHaveAttribute('href', '/home');
  });
});
