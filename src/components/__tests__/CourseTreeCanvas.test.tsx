import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { COURSES } from '@/data/courses';
import { layoutCourseTree } from '@/lib/layoutTree';
import { CourseTreeCanvas } from '@/components/CourseTreeCanvas';

describe('CourseTreeCanvas', () => {
  const demoCourse = COURSES[1]; // DEMO201: Ch1 & Ch2 multi-lesson, Ch3 & Ch4 leaf chapters
  const layout = layoutCourseTree(demoCourse);

  it('animates zoom in up to 250%, zoom out, reset, and sets responsive minWidth for smaller viewports', () => {
    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;
    expect(zoomWrapper).toHaveClass(
      'transition-[width,max-width,min-width,transform]',
      'duration-200',
      'ease-out'
    );
    expect(zoomWrapper.style.width).toBe('100%');
    expect(zoomWrapper.style.minWidth).toBe(`${Math.round(Math.min(layout.width, 640))}px`);

    const zoomInBtn = screen.getByRole('button', { name: 'Zoom in' });
    const zoomOutBtn = screen.getByRole('button', { name: 'Zoom out' });
    const resetBtn = screen.getByRole('button', { name: 'Reset zoom' });
    const fitBtn = screen.getByRole('button', { name: 'Fit tree to screen' });

    for (const btn of [zoomInBtn, zoomOutBtn, resetBtn, fitBtn]) {
      expect(btn).toHaveClass(
        'bg-[var(--surface-1)]',
        'border-[var(--border-strong)]',
        'max-sm:after:h-[44px]',
        'max-sm:after:w-[44px]'
      );
      expect(btn.className).not.toMatch(/(?:^|\s|dark:)(?:bg-white|border-slate-|text-slate-|bg-slate-|#121926|#1b2436)/);
    }

    fireEvent.click(zoomInBtn);
    expect(resetBtn).toHaveTextContent('110%');
    expect(zoomWrapper.style.width).toBe('110%');

    // Zoom all the way up to 250%
    for (let i = 0; i < 20; i++) {
      fireEvent.click(zoomInBtn);
    }
    expect(resetBtn).toHaveTextContent('250%');
    expect(zoomWrapper.style.width).toBe('250%');

    fireEvent.click(resetBtn);
    expect(resetBtn).toHaveTextContent('100%');
    expect(zoomWrapper.style.width).toBe('100%');

    fireEvent.click(zoomOutBtn);
    expect(resetBtn).toHaveTextContent('90%');
    expect(zoomWrapper.style.width).toBe('90%');
  });

  it('supports free 2D click-and-drag panning (both sideways and up/down), resets pan on Reset zoom, and suppresses accidental node click after drag', () => {
    const onSelectChapter = vi.fn();
    const ch1 = demoCourse.chapters[0];

    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={onSelectChapter}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const scrollEl = container.querySelector('[data-testid="tree-scroll-container"]') as HTMLElement;
    const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;
    expect(scrollEl).toHaveClass('cursor-grab', 'touch-none');
    expect(zoomWrapper.style.transform).toBe('translate(0px, 0px)');

    fireEvent.mouseDown(scrollEl, { button: 0, clientX: 200, clientY: 200 });
    expect(scrollEl).toHaveClass('cursor-grabbing');

    fireEvent.mouseMove(scrollEl, { clientX: 160, clientY: 150 });
    expect(zoomWrapper.style.transform).toBe('translate(-40px, -50px)');

    fireEvent.mouseUp(scrollEl);
    expect(scrollEl).toHaveClass('cursor-grab');

    // Clicking a node immediately after a drag (>5px) is suppressed once
    const ch1Group = container.querySelector(`g[data-node-id="${ch1.id}"]`) as SVGGElement;
    fireEvent.click(ch1Group);
    expect(onSelectChapter).not.toHaveBeenCalled();

    // Next normal click works as expected
    fireEvent.click(ch1Group);
    expect(onSelectChapter).toHaveBeenCalledWith(ch1);

    // Touch swipe gestures also pan freely in 2D
    fireEvent.touchStart(scrollEl, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(scrollEl, { touches: [{ clientX: 130, clientY: 145 }] });
    expect(zoomWrapper.style.transform).toBe('translate(-10px, -5px)');
    fireEvent.touchEnd(scrollEl);

    // Reset zoom button resets pan to (0, 0)
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(zoomWrapper.style.transform).toBe('translate(0px, 0px)');

    // Panning is clamped to container + tree boundaries (cannot pan endlessly off-screen)
    Object.defineProperty(scrollEl, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(scrollEl, 'clientHeight', { configurable: true, value: 500 });
    Object.defineProperty(zoomWrapper, 'offsetWidth', { configurable: true, value: 800 });
    Object.defineProperty(zoomWrapper, 'offsetHeight', { configurable: true, value: 700 });

    fireEvent.mouseDown(scrollEl, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.mouseMove(scrollEl, { clientX: -5000, clientY: -5000 });
    expect(zoomWrapper.style.transform).toBe('translate(-464px, -264px)');

    fireEvent.mouseMove(scrollEl, { clientX: 5000, clientY: 5000 });
    expect(zoomWrapper.style.transform).toBe('translate(64px, 64px)');
    fireEvent.mouseUp(scrollEl);
  });

  it('dims multi-lesson chapters when statusFilter matches none of their lessons', () => {
    const ch1 = demoCourse.chapters[0];
    const ch2 = demoCourse.chapters[1];

    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{
          [ch1.lessons[0].id]: 'done',
        }}
        statusFilter="done"
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const ch1Group = container.querySelector(`g[data-node-id="${ch1.id}"]`) as SVGGElement;
    const ch2Group = container.querySelector(`g[data-node-id="${ch2.id}"]`) as SVGGElement;

    expect(ch1Group.style.opacity).toBe('1');
    expect(ch2Group.style.opacity).toBe('0.3');
  });

  it('hides status badge completely on todo leaf chapters and renders circular badges when non-todo', () => {
    const leafCh3 = demoCourse.chapters[2];
    const leafCh4 = demoCourse.chapters[3];

    const { container, rerender } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const ch3Group = container.querySelector(`g[data-node-id="${leafCh3.id}"]`) as SVGGElement;
    expect(ch3Group.querySelector('[data-status-badge]')).toBeNull();
    expect(ch3Group.textContent).not.toContain('○');

    rerender(
      <CourseTreeCanvas
        layout={layout}
        statuses={{
          [leafCh3.id]: 'done',
          [leafCh4.id]: 'learning',
        }}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const doneBadge = ch3Group.querySelector('[data-status-badge="done"]');
    expect(doneBadge).not.toBeNull();
    expect(doneBadge?.querySelector('circle')).toHaveAttribute('fill', '#15803d');

    const ch4Group = container.querySelector(`g[data-node-id="${leafCh4.id}"]`) as SVGGElement;
    const learningBadge = ch4Group.querySelector('[data-status-badge="learning"]');
    expect(learningBadge).not.toBeNull();
    expect(learningBadge?.querySelector('circle')).toHaveAttribute('fill', '#7c3aed');
  });

  it('renders all-skipped multi-lesson chapter 0/0 pill in slate #64748b instead of green #16a34a', () => {
    const ch1 = demoCourse.chapters[0];
    const ch2 = demoCourse.chapters[1];
    const allSkippedStatuses = Object.fromEntries(ch1.lessons.map((l) => [l.id, 'skipped' as const]));

    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{
          ...allSkippedStatuses,
          [ch2.lessons[0].id]: 'done',
          ...Object.fromEntries(
            (ch2.lessons[0].supplements ?? []).map((cn) => [cn.id, 'skipped' as const])
          ),
          ...Object.fromEntries(ch2.lessons.slice(1).map((l) => [l.id, 'skipped' as const])),
        }}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const ch1Group = container.querySelector(`g[data-node-id="${ch1.id}"]`) as SVGGElement;
    expect(ch1Group.textContent).toContain('0/0');
    const ch1Pills = ch1Group.querySelectorAll('rect[rx="10"]');
    expect(ch1Pills[0]).toHaveAttribute('fill', '#64748b');

    const ch2Group = container.querySelector(`g[data-node-id="${ch2.id}"]`) as SVGGElement;
    expect(ch2Group.textContent).toContain('1/1');
    const ch2Pills = ch2Group.querySelectorAll('rect[rx="10"]');
    expect(ch2Pills[0]).toHaveAttribute('fill', '#15803d');
  });

  it('handles Shift+Click and context menu on leaf chapters & lessons, and ignores context menu on multi-lesson chapters', () => {
    const onQuickToggleDone = vi.fn();
    const onContextMenuLesson = vi.fn();
    const ch1 = demoCourse.chapters[0];
    const lesson1 = ch1.lessons[0];
    const leafCh3 = demoCourse.chapters[2];

    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={onQuickToggleDone}
        onContextMenuLesson={onContextMenuLesson}
      />
    );

    const lessonGroup = container.querySelector(`g[data-node-id="${lesson1.id}"]`) as SVGGElement;
    fireEvent.click(lessonGroup, { shiftKey: true });
    expect(onQuickToggleDone).toHaveBeenCalledWith(lesson1.id);

    const ch3Group = container.querySelector(`g[data-node-id="${leafCh3.id}"]`) as SVGGElement;
    fireEvent.click(ch3Group, { shiftKey: true });
    expect(onQuickToggleDone).toHaveBeenCalledWith(leafCh3.id);

    fireEvent.contextMenu(ch3Group);
    expect(onContextMenuLesson).toHaveBeenCalledTimes(1);
    expect(onContextMenuLesson.mock.calls[0][0]).toBe(leafCh3.id);

    const ch1Group = container.querySelector(`g[data-node-id="${ch1.id}"]`) as SVGGElement;
    fireEvent.contextMenu(ch1Group);
    expect(onContextMenuLesson).toHaveBeenCalledTimes(1);
  });

  it('updates zoom on two-finger pinch and disables width transition while pinching', () => {
    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const canvasContainer = container.querySelector('.touch-none') as HTMLDivElement;
    const zoomWrapper = canvasContainer.firstElementChild as HTMLDivElement;
    expect(zoomWrapper.className).toContain('transition-[width,max-width,min-width,transform]');

    fireEvent.touchStart(canvasContainer, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 100, clientY: 0 },
      ],
    });
    expect(zoomWrapper.className).not.toContain('transition-[width,max-width,min-width,transform]');

    fireEvent.touchMove(canvasContainer, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 150, clientY: 0 },
      ],
    });
    expect(screen.getByText('150%')).toBeInTheDocument();

    fireEvent.touchEnd(canvasContainer, { touches: [] });
    expect(zoomWrapper.className).toContain('transition-[width,max-width,min-width,transform]');
  });

  it('centers mathematically on the first click of Fit and Reset zoom (100%)', () => {
    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onQuickToggleDone={vi.fn()}
        onContextMenuLesson={vi.fn()}
      />
    );

    const scrollEl = container.querySelector('.touch-none') as HTMLDivElement;
    const zoomWrapper = scrollEl.firstElementChild as HTMLDivElement;
    Object.defineProperty(scrollEl, 'clientWidth', { configurable: true, value: 360 });
    // Even if offsetWidth is stale (e.g. 0), first click of Fit and Reset zoom centers mathematically
    Object.defineProperty(zoomWrapper, 'offsetWidth', { configurable: true, value: 0 });

    fireEvent.click(screen.getByRole('button', { name: 'Fit tree to screen' }));
    expect(zoomWrapper.style.transform).toBe('translate(0px, 0px)');

    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    const expectedMinW = Math.round(Math.min(layout.width, 640));
    const expectedCenterPanX = -Math.round((expectedMinW - 360) / 2);
    expect(zoomWrapper.style.transform).toBe(`translate(${expectedCenterPanX}px, 0px)`);
  });

  it('renders supplements with Teal fill, --svg-node-stroke outline, dashed stroke for informational supplements, and Shift+Click only on trackable leaves', () => {
    const onQuickToggleDone = vi.fn();
    const onSelectSupplement = vi.fn();
    const { container } = render(
      <CourseTreeCanvas
        layout={layout}
        statuses={{}}
        onSelectLesson={vi.fn()}
        onSelectChapter={vi.fn()}
        onSelectSupplement={onSelectSupplement}
        onQuickToggleDone={onQuickToggleDone}
        onContextMenuLesson={vi.fn()}
      />
    );

    const trackableLeaf = container.querySelector(
      'g[data-node-id="demo201-s1-s1-office-hours-prep"]'
    ) as SVGGElement;
    expect(trackableLeaf).toHaveAttribute('data-node-kind', 'supplement');
    expect(trackableLeaf.querySelector('rect.node-rect')).toHaveAttribute(
      'fill',
      'var(--svg-supplement-fill)'
    );
    expect(trackableLeaf.querySelector('rect.node-rect')).toHaveAttribute(
      'stroke',
      'var(--svg-node-stroke)'
    );
    fireEvent.click(trackableLeaf, { shiftKey: true });
    expect(onQuickToggleDone).toHaveBeenCalledWith('demo201-s1-s1-office-hours-prep');

    const infoNode = container.querySelector(
      'g[data-node-id="demo201-ch1-s1-syllabus-reference-card"]'
    ) as SVGGElement;
    expect(infoNode).toHaveAttribute('data-status', 'info');
    expect(infoNode.querySelector('rect.node-rect')).toHaveAttribute('stroke-dasharray', '6 3');
    fireEvent.click(infoNode, { shiftKey: true });
    expect(onQuickToggleDone).toHaveBeenCalledTimes(1);
    expect(onSelectSupplement).toHaveBeenCalledWith('demo201-ch1-s1-syllabus-reference-card');
  });

  describe('initial viewport fit behavior', () => {
    const origInnerWidth = window.innerWidth;

    afterEach(() => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: origInnerWidth,
      });
      vi.restoreAllMocks();
    });

    it('auto-fits zoom on mobile (< 640px) mount when container clientWidth is 360', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 375,
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);

      const { container } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const expectedFit = Math.max(0.5, Math.min(1, Number(((360 - 16) / layout.width).toFixed(2))));
      const expectedPct = `${Math.round(expectedFit * 100)}%`;
      const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;

      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent(expectedPct);
      expect(zoomWrapper.style.width).toBe(expectedPct);
      expect(zoomWrapper.style.transform).toBe('translate(0px, 0px)');
    });

    it('centers pan mathematically on narrow mobile (< 640px, clientWidth = 280) and resets to 100%', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 375,
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(280);

      const { container } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;
      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('50%');
      // minW at 0.5 zoom is Math.round(Math.min(layout.width, 640) * 0.5) = 320; -Math.round((320 - 280) / 2) = -20
      expect(zoomWrapper.style.transform).toBe('translate(-20px, 0px)');

      fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%');
      const expectedResetPanX = -Math.round((Math.round(Math.min(layout.width, 640)) - 280) / 2);
      expect(zoomWrapper.style.transform).toBe(`translate(${expectedResetPanX}px, 0px)`);
    });

    it('falls back to window.innerWidth on mobile (< 640px) mount when JSDOM clientWidth is 0', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 375,
      });

      render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('50%');
    });

    it('stays at 100% zoom on desktop (>= 640px) mount', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 1280,
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960);

      const { container } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;
      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%');
      expect(zoomWrapper.style.width).toBe('100%');
    });
  });

  describe('M2 dimming & unified container progress badge', () => {
    it('keeps multi-lesson chapters un-dimmed when a child chapter/lesson supplement matches statusFilter, dims non-trackable & unmatched spine parents, and uses unified container badge on spine parents', () => {
      const ch1 = demoCourse.chapters[0];
      const ch2 = demoCourse.chapters[1];
      const ch2L1Sup = ch2.lessons[0].supplements![0];
      const ch1RefCard = ch1.supplements![0]; // trackable: false
      const spineParent = demoCourse.supplements![0]; // demo201-s1-midterm-checkpoint
      const spineChild = spineParent.children![0];

      // 1. All-skipped spine parent renders 0/0 pill in slate #64748b; default uncompleted renders #0f172b
      const { container, rerender } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onSelectSupplement={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const spineGroup = container.querySelector(`g[data-node-id="${spineParent.id}"]`) as SVGGElement;
      expect(spineGroup.textContent).toContain('0/1');
      expect(spineGroup.querySelector('rect[rx="10"]')).toHaveAttribute('fill', '#0f172b');

      rerender(
        <CourseTreeCanvas
          layout={layout}
          statuses={{
            [spineChild.id]: 'skipped',
            [ch2L1Sup.id]: 'done',
          }}
          statusFilter="done"
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onSelectSupplement={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      // All-skipped spine parent pill turns slate #64748b with 0/0 and dims under Done filter
      expect(spineGroup.textContent).toContain('0/0');
      expect(spineGroup.querySelector('rect[rx="10"]')).toHaveAttribute('fill', '#64748b');
      expect(spineGroup.style.opacity).toBe('0.3');

      // Non-trackable supplement dims under Done filter
      const nonTrackableGroup = container.querySelector(
        `g[data-node-id="${ch1RefCard.id}"]`
      ) as SVGGElement;
      expect(nonTrackableGroup.style.opacity).toBe('0.3');

      // Multi-lesson Ch2 stays un-dimmed because ch2L1Sup matches 'done'
      const ch2Group = container.querySelector(`g[data-node-id="${ch2.id}"]`) as SVGGElement;
      expect(ch2Group.style.opacity).toBe('1');
    });
  });

  describe('M4 pan/hover memoization & unmount timer cleanup', () => {
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('updates zoomWrapper.style.transform live during mouseMove and commits pan on mouseUp without recreating SVG nodes', () => {
      const ch1 = demoCourse.chapters[0];
      const l1 = ch1.lessons[0];

      const { container } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onSelectSupplement={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const scrollEl = container.querySelector('[data-testid="tree-scroll-container"]') as HTMLElement;
      const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;
      const svgBefore = container.querySelector('svg[role="img"]');
      const edgesBefore = svgBefore?.querySelector('g');
      const ch1Before = container.querySelector(`g[data-node-id="${ch1.id}"]`);
      const l1Before = container.querySelector(`g[data-node-id="${l1.id}"]`);

      fireEvent.mouseDown(scrollEl, { button: 0, clientX: 200, clientY: 200 });
      fireEvent.mouseMove(scrollEl, { clientX: 160, clientY: 150 });
      expect(zoomWrapper.style.transform).toBe('translate(-40px, -50px)');

      // During drag: exact SVG and node DOM identity preserved
      expect(container.querySelector('svg[role="img"]')).toBe(svgBefore);
      expect(svgBefore?.querySelector('g')).toBe(edgesBefore);
      expect(container.querySelector(`g[data-node-id="${ch1.id}"]`)).toBe(ch1Before);
      expect(container.querySelector(`g[data-node-id="${l1.id}"]`)).toBe(l1Before);

      // On mouseUp: setPan commits final dragged position and still preserves SVG node identity
      fireEvent.mouseUp(scrollEl);
      expect(zoomWrapper.style.transform).toBe('translate(-40px, -50px)');
      expect(container.querySelector('svg[role="img"]')).toBe(svgBefore);
      expect(container.querySelector(`g[data-node-id="${ch1.id}"]`)).toBe(ch1Before);
      expect(container.querySelector(`g[data-node-id="${l1.id}"]`)).toBe(l1Before);
    });

    it('preserves dragged pan offset when transitioning from 1-finger drag to 2-finger pinch', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 1280,
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960);

      const { container } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const scrollEl = container.querySelector('[data-testid="tree-scroll-container"]') as HTMLElement;
      const zoomWrapper = container.querySelector('svg[role="img"]')?.parentElement as HTMLElement;

      // 1-finger drag (-30px, -20px)
      fireEvent.touchStart(scrollEl, { touches: [{ clientX: 100, clientY: 100 }] });
      fireEvent.touchMove(scrollEl, { touches: [{ clientX: 70, clientY: 80 }] });
      expect(zoomWrapper.style.transform).toBe('translate(-30px, -20px)');

      // 2-finger pinch takeover commits pan (-30, -20) before scaling
      fireEvent.touchStart(scrollEl, {
        touches: [
          { clientX: 100, clientY: 100 },
          { clientX: 200, clientY: 100 },
        ],
      });
      fireEvent.touchMove(scrollEl, {
        touches: [
          { clientX: 100, clientY: 100 },
          { clientX: 250, clientY: 100 },
        ],
      });
      fireEvent.touchEnd(scrollEl, { touches: [] });

      expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('150%');
      // Dragged vertical pan -20px must be preserved (not snapped back to 0px)
      expect(zoomWrapper.style.transform).toContain('-20px)');
      expect(zoomWrapper.style.transform).not.toBe('translate(0px, 0px)');
    });

    it('keeps SVG node identity when hovering nodes without prerequisites and toggles node-highlighted on prerequisites when hovering dependent nodes', () => {
      const ch1 = demoCourse.chapters[0];
      const l1 = ch1.lessons[0]; // no prerequisites
      const l2 = ch1.lessons[1]; // prerequisites: [l1.id]

      const { container, rerender } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const svgBefore = container.querySelector('svg[role="img"]');
      const l1El = container.querySelector(`g[data-node-id="${l1.id}"]`) as SVGGElement;
      const l2El = container.querySelector(`g[data-node-id="${l2.id}"]`) as SVGGElement;

      // Hovering node without prerequisites leaves all nodes untouched and non-highlighted
      fireEvent.mouseEnter(l1El);
      expect(container.querySelectorAll('g.node-highlighted')).toHaveLength(0);
      expect(container.querySelector(`g[data-node-id="${l1.id}"]`)).toBe(l1El);
      expect(container.querySelector(`g[data-node-id="${l2.id}"]`)).toBe(l2El);
      fireEvent.mouseLeave(l1El);

      // Hovering node with prerequisites highlights l1 only and removes on mouseLeave
      fireEvent.mouseEnter(l2El);
      expect(l1El).toHaveClass('node-highlighted');
      expect(l2El).not.toHaveClass('node-highlighted');
      fireEvent.mouseLeave(l2El);
      expect(l1El).not.toHaveClass('node-highlighted');

      // Re-rendering with fresh callback identities preserves SVG and node DOM identity
      const sameStatuses = {};
      rerender(
        <CourseTreeCanvas
          layout={layout}
          statuses={sameStatuses}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
          onHoverLesson={vi.fn()}
          onLeaveLesson={vi.fn()}
        />
      );
      expect(container.querySelector('svg[role="img"]')).toBe(svgBefore);
      expect(container.querySelector(`g[data-node-id="${l1.id}"]`)).toBe(l1El);
      expect(container.querySelector(`g[data-node-id="${l2.id}"]`)).toBe(l2El);
    });

    it('clears the 50ms drag reset timeout cleanly on unmount [PERF-005]', () => {
      vi.useFakeTimers();
      const clearTimeoutSpy = vi.spyOn(window, 'clearTimeout');

      const { container, unmount } = render(
        <CourseTreeCanvas
          layout={layout}
          statuses={{}}
          onSelectLesson={vi.fn()}
          onSelectChapter={vi.fn()}
          onQuickToggleDone={vi.fn()}
          onContextMenuLesson={vi.fn()}
        />
      );

      const scrollEl = container.querySelector('[data-testid="tree-scroll-container"]') as HTMLElement;
      fireEvent.mouseDown(scrollEl, { button: 0, clientX: 200, clientY: 200 });
      fireEvent.mouseMove(scrollEl, { clientX: 160, clientY: 150 });
      fireEvent.mouseUp(scrollEl);

      expect(vi.getTimerCount()).toBe(1);
      unmount();

      expect(clearTimeoutSpy).toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
      vi.advanceTimersByTime(100);
    });
  });
});
