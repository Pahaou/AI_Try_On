import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

/** Một dòng mở ra thành form sửa. */
export const Disclosure = ({ summary, children }: { summary: ReactNode; children: ReactNode }) => (
  <details className="group">
    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2 text-sm font-medium underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
      {summary}
      <ChevronDown size={18} aria-hidden="true" className="ml-auto shrink-0 group-open:rotate-180" />
    </summary>
    {children}
  </details>
);
