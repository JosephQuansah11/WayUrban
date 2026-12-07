import React from 'react';

interface SectionCardProps {
  children: React.ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div';
  ariaLabel?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  children,
  className = '',
  as: Tag = 'div',
  ariaLabel,
}) => (
  <Tag
    aria-label={ariaLabel}
    className={`rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900 ${className}`}
  >
    {children}
  </Tag>
);
