import { cn } from '../../lib/utils/cn';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'ghost' | 'accent';

interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}

const variants: Record<BadgeVariant, string> = {
  default: 'bg-white/5 text-text-muted border border-border font-medium text-xs',
  success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium text-xs',
  warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20 font-medium text-xs',
  danger: 'bg-red-500/10 text-red-400 border border-red-500/20 font-medium text-xs',
  info: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium text-xs',
  ghost: 'bg-transparent text-text-muted border border-border-soft font-medium text-xs',
  accent: 'bg-accent-22 text-indigo-300 border border-accent-55 font-medium text-xs',
};

export function Badge({ variant = 'default', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
