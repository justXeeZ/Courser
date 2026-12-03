import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RecommendedGroupBox } from '@/components/RecommendedGroupBox';

describe('RecommendedGroupBox', () => {
  it('renders .recommended-group-box, Recommended heading, custom testId, headerPaddingClass, and children', () => {
    const { container } = render(
      <RecommendedGroupBox testId="rec-box" headerPaddingClass="px-2.5 py-1.5">
        <p>Recommended item</p>
      </RecommendedGroupBox>
    );

    const box = screen.getByTestId('rec-box');
    expect(box).toHaveClass('recommended-group-box');
    expect(screen.getByRole('heading', { level: 4, name: 'Recommended' })).toBeInTheDocument();
    expect(screen.getByText('Recommended item')).toBeInTheDocument();
    expect(container.querySelector('.px-2\\.5.py-1\\.5')).not.toBeNull();
  });
});
