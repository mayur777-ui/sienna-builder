import { InputHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-lg border px-3 py-2 text-sm',
        'bg-surface border-border text-text placeholder-text-faint',
        'focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent-33',
        'transition-colors duration-200',
        error && 'border-red-500 focus:ring-red-500',
        props.disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
);

Input.displayName = 'Input';
