import type { ReactNode } from 'react';
import { isValidExternalUrl } from '../api.ts';

export function SafeLink({
  href,
  children,
  className = '',
  title,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  if (!isValidExternalUrl(href)) {
    return null;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      className={className}
    >
      {children}
    </a>
  );
}
