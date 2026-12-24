'use client';
import { useEffect } from 'react';
import { remember } from '@/lib/client/store';
import { startTour } from '@/lib/client/tour';

export function FirstVisit() {
  useEffect(() => {
    if (remember('toured')) return;
    const timer = setTimeout(() => {
      remember('toured', '1');
      startTour('/');
    }, 700);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
