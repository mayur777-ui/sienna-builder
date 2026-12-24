import { cn } from '../../lib/utils/cn';

export function FormError({ children, className }: { children: React.ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <p className={cn('text-xs text-red-400 mt-1', className)} role="alert">
      {children}
    </p>
  );
}
