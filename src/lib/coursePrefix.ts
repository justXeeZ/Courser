export function deriveCoursePrefix(courseCode: string): string {
  const cleaned = courseCode.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return cleaned || 'course';
}
