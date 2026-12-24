import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Dashboard } from '../index';
import { useProjectStore } from '../../../store/useProjectStore';
import { analyticsApi } from '../../../api/urls/analytics';

vi.mock('../../../api/urls/analytics', () => ({
  analyticsApi: {
    dashboard: vi.fn(),
    suggestions: vi.fn(),
  },
}));

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useProjectStore.getState().clearProject();
  });

  it('renders empty state when no project is selected', () => {
    renderDashboard();
    expect(screen.getByText('Ningún proyecto seleccionado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear proyecto' })).toBeInTheDocument();
  });

  it('renders dashboard metrics and suggestions when project is selected', async () => {
    useProjectStore.getState().setProject('proj-1', 'Sienna');

    vi.mocked(analyticsApi.dashboard).mockResolvedValue({
      total_conversations: 42,
      today_conversations: 5,
      total_messages: 120,
      active_flows: 3,
      most_active_flow: { _id: 'f1', name: 'Soporte', count: 18 },
      recent_conversations: [
        { _id: 'c1', session_id: 'sess-123', state: { step: 'idle' }, updatedAt: '2026-01-01T10:00:00Z' },
      ],
    });
    vi.mocked(analyticsApi.suggestions).mockResolvedValue([
      { type: 'missing_flow', message: 'Agrega un flujo de bienvenida', severity: 'medium' },
    ]);

    renderDashboard();

    await waitFor(() => {
      expect(screen.getByText('42')).toBeInTheDocument();
    });
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Soporte')).toBeInTheDocument();
    expect(screen.getByText('sess-123')).toBeInTheDocument();
    expect(screen.getByText('Agrega un flujo de bienvenida')).toBeInTheDocument();
  });
});
