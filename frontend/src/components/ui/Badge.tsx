import { cn } from '../../lib/utils/cn';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'ghost' | 'accent';

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}

const variants: Record<BadgeVariant, string> = {
  default: 'bg-surface text-text-muted-2 border border-border font-body font-regular text-xs tracking-caps uppercase',
  success: 'bg-surface text-success border border-border-soft',
  warning: 'bg-surface text-amber-300 border border-border-soft',
  danger: 'bg-surface text-red-300 border border-border-soft',
  info: 'bg-surface text-accent border border-border-soft',
  ghost: 'bg-transparent text-text-muted-2 border border-border-soft',
  accent: 'bg-accent-22 text-accent border border-accent-55 font-body font-medium',
};

export function Badge({ variant = 'default', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
