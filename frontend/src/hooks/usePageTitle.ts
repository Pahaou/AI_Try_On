import { useEffect } from 'react';

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Mai Beauty` : 'Mai Beauty';
  }, [title]);
}
