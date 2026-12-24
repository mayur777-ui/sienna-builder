import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../Button';
import { Badge } from '../Badge';

describe('Button', () => {
  it('renders children and handles click', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Guardar</Button>);
    const btn = screen.getByRole('button', { name: 'Guardar' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables button when loading is true', () => {
    render(<Button loading>Enviando</Button>);
    const btn = screen.getByRole('button', { name: 'Enviando' });
    expect(btn).toBeDisabled();
  });

  it('applies variant classes', () => {
    render(<Button variant="danger">Eliminar</Button>);
    const btn = screen.getByRole('button', { name: 'Eliminar' });
    expect(btn.className).toContain('bg-red-600');
  });
});

describe('Badge', () => {
  it('renders children with default and accent variants', () => {
    const { rerender } = render(<Badge>Activo</Badge>);
    expect(screen.getByText('Activo')).toBeInTheDocument();

    rerender(<Badge variant="accent">Pro</Badge>);
    const badge = screen.getByText('Pro');
    expect(badge.className).toContain('bg-accent-22');
  });
});
