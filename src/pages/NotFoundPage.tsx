import { CourseNotFoundView } from '@/components/CourseNotFoundView';

export function NotFoundPage() {
  return (
    <CourseNotFoundView
      title="404 — Page Not Found"
      description="The page you are looking for does not exist or may have moved."
      ctaLabel="Back to All Courses"
      ctaTo="/"
    />
  );
}
