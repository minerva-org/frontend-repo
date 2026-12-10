// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import MinervaMetricsAssistant from './MinervaMetricsAssistant';
import { askMetricsAssistant } from '../../services/metricsAssistantService';
import { SidebarProvider, useSidebar } from '../../context/SidebarContext';

function AbrirSidebarMovil() {
  const { openMobile, closeMobile } = useSidebar();
  return (
    <>
      <button type="button" onClick={openMobile}>abrir sidebar</button>
      <button type="button" onClick={closeMobile}>cerrar sidebar</button>
    </>
  );
}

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

  it('muestra la burbuja "¡Pregúntame, profe!" que abre el chat y se oculta mientras está abierto', () => {
    render(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" />);

    const burbuja = screen.getByText('¡Pregúntame, profe!');
    expect(burbuja.getAttribute('aria-hidden')).toBe('true');
    fireEvent.click(burbuja);

    expect(screen.getByLabelText('Minerva, asistente de métricas')).toBeTruthy();
    expect(screen.queryByText('¡Pregúntame, profe!')).toBeNull();

    fireEvent.click(screen.getByLabelText('Cerrar asistente Minerva'));
    expect(screen.getByText('¡Pregúntame, profe!')).toBeTruthy();
  });

  it('oculta el widget mientras el sidebar de celular está abierto', () => {
    render(
      <SidebarProvider>
        <AbrirSidebarMovil />
        <MinervaMetricsAssistant scope="GRUPO" entityId="G1" />
      </SidebarProvider>,
    );
    expect(screen.getByText('¡Pregúntame, profe!')).toBeTruthy();

    fireEvent.click(screen.getByText('abrir sidebar'));
    // Sigue en el DOM para animar la salida, pero fuera y sin poder usarse.
    const burbuja = screen.getByText('¡Pregúntame, profe!');
    const buho = screen.getByLabelText('Consultar a Minerva');
    expect(burbuja.classList.contains('is-fuera')).toBe(true);
    expect(buho.classList.contains('is-fuera')).toBe(true);
    expect(buho.hasAttribute('inert')).toBe(true);

    fireEvent.click(screen.getByText('cerrar sidebar'));
    expect(burbuja.classList.contains('is-fuera')).toBe(false);
    expect(buho.classList.contains('is-fuera')).toBe(false);
    expect(buho.hasAttribute('inert')).toBe(false);
  });

  it('Enter envía la pregunta y Shift+Enter no', async () => {
    vi.mocked(askMetricsAssistant).mockClear();
    vi.mocked(askMetricsAssistant).mockResolvedValue({ answer: 'Listo', model: 'test' });
    render(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" />);
    fireEvent.click(screen.getByLabelText('Consultar a Minerva'));
    const campo = screen.getByLabelText('Mensaje para Minerva');

    fireEvent.change(campo, { target: { value: '¿Cómo va el grupo?' } });
    fireEvent.keyDown(campo, { key: 'Enter', shiftKey: true });
    expect(askMetricsAssistant).not.toHaveBeenCalled();

    fireEvent.keyDown(campo, { key: 'Enter' });
    await screen.findByText('Listo');
    expect(askMetricsAssistant).toHaveBeenCalledTimes(1);
    expect(vi.mocked(askMetricsAssistant).mock.calls[0][2]).toBe('¿Cómo va el grupo?');
  });

  it('se oculta (p. ej. con el canvas abierto) sin perder la conversación', async () => {
    vi.mocked(askMetricsAssistant).mockResolvedValue({ answer: 'Respuesta previa', model: 'test' });
    const { rerender } = render(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" />);

    fireEvent.click(screen.getByLabelText('Consultar a Minerva'));
    fireEvent.click(screen.getByText('Interpreta el desempeño actual del grupo.'));
    await screen.findByText('Respuesta previa');

    rerender(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" oculto />);
    expect(screen.queryByLabelText('Consultar a Minerva')).toBeNull();
    expect(screen.queryByText('Respuesta previa')).toBeNull();

    rerender(<MinervaMetricsAssistant scope="GRUPO" entityId="G1" />);
    expect(screen.getByText('Respuesta previa')).toBeTruthy();
  });
});
