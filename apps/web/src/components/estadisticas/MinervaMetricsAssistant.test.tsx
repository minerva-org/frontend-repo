// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import MinervaMetricsAssistant from './MinervaMetricsAssistant';
import { askMetricsAssistant } from '../../services/metricsAssistantService';

vi.mock('../../services/metricsAssistantService', () => ({
  askMetricsAssistant: vi.fn(),
}));

afterEach(cleanup);

describe('MinervaMetricsAssistant', () => {
  it('muestra el markdown de Minerva con formato y sin HTML ni enlaces peligrosos', async () => {
    vi.mocked(askMetricsAssistant).mockResolvedValue({
      answer: '**Hola** grupo\n\n- Uno\n- Dos\n\n<img src=x onerror=alert(1)> [clic](javascript:alert(1))',
      model: 'test',
    });
    const { container } = render(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" />);

    fireEvent.click(screen.getByLabelText('Consultar a Minerva'));
    fireEvent.click(screen.getByText('Interpreta el desempeño actual del grupo.'));

    await waitFor(() => expect(container.querySelector('.minerva-message-assistant strong')).not.toBeNull());
    const respuesta = container.querySelector('.minerva-message-assistant');
    expect(respuesta?.querySelector('strong')?.textContent).toBe('Hola');
    expect(respuesta?.textContent).not.toContain('**');
    expect(respuesta?.querySelectorAll('li')).toHaveLength(2);
    expect(respuesta?.querySelector('img')).toBeNull();
    const enlaces = [...(respuesta?.querySelectorAll('a') ?? [])];
    expect(enlaces.some((a) => (a.getAttribute('href') ?? '').startsWith('javascript'))).toBe(false);
  });
});
