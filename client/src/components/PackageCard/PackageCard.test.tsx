import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PackageCard } from './PackageCard';
import type { WarehousePackage } from '../../models/package.model';

function createSamplePackage(
  overrides: Partial<WarehousePackage> = {},
): WarehousePackage {
  return {
    id: '7f1a4b20-1c8e-4d9a-9f12-000000000001',
    trackingCode: 'LTK-4092-ES',
    destinationHub: 'Madrid - Barajas Hub',
    weightKg: 2.4,
    priority: 'CRITICAL',
    status: 'IN_TRANSIT',
    timestamp: new Date('2026-11-28T08:15:00.000Z'),
    ...overrides,
  };
}

describe('PackageCard — contrato props/callback y desacoplamiento (RA3)', () => {
  it('renderiza todos los datos del paquete solo a partir de props, sin servicios ni contextos', () => {
    const pkg = createSamplePackage();
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    expect(screen.getByText('LTK-4092-ES')).toBeInTheDocument();
    expect(screen.getByText(/Madrid - Barajas Hub/)).toBeInTheDocument();
    expect(screen.getByText(/2\.40 kg/)).toBeInTheDocument();
    expect(screen.getByText('Crítica')).toBeInTheDocument();
    expect(screen.getByText('En tránsito')).toBeInTheDocument();
  });

  it('emite { id, newStatus: "INSPECTED" } al pulsar el botón de inspeccionar', () => {
    const pkg = createSamplePackage({ status: 'IN_TRANSIT' });
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    const inspectBtn = screen.getByTestId('inspect-button');
    expect(inspectBtn).toHaveAttribute('disabled', 'false');

    fireEvent.click(inspectBtn);

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith({
      id: pkg.id,
      newStatus: 'INSPECTED',
    });
  });

  it('emite { id, newStatus: "REJECTED" } al pulsar el botón de rechazar', () => {
    const pkg = createSamplePackage({ status: 'IN_TRANSIT' });
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    const rejectBtn = screen.getByTestId('reject-button');
    expect(rejectBtn).toHaveAttribute('disabled', 'false');

    fireEvent.click(rejectBtn);

    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith({
      id: pkg.id,
      newStatus: 'REJECTED',
    });
  });

  it('deshabilita el botón de inspeccionar cuando el paquete ya es INSPECTED y no emite evento redundante', () => {
    const pkg = createSamplePackage({ status: 'INSPECTED' });
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    const inspectBtn = screen.getByTestId('inspect-button');
    const rejectBtn = screen.getByTestId('reject-button');

    expect(inspectBtn).toHaveAttribute('disabled', 'true');
    expect(rejectBtn).toHaveAttribute('disabled', 'false');

    fireEvent.click(inspectBtn);
    expect(onStatusChange).not.toHaveBeenCalled();

    fireEvent.click(rejectBtn);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith({
      id: pkg.id,
      newStatus: 'REJECTED',
    });
  });

  it('deshabilita el botón de rechazar cuando el paquete ya es REJECTED y no emite evento redundante', () => {
    const pkg = createSamplePackage({ status: 'REJECTED' });
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    const inspectBtn = screen.getByTestId('inspect-button');
    const rejectBtn = screen.getByTestId('reject-button');

    expect(rejectBtn).toHaveAttribute('disabled', 'true');
    expect(inspectBtn).toHaveAttribute('disabled', 'false');

    fireEvent.click(rejectBtn);
    expect(onStatusChange).not.toHaveBeenCalled();

    fireEvent.click(inspectBtn);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith({
      id: pkg.id,
      newStatus: 'INSPECTED',
    });
  });

  it('no muta el objeto packageData recibido por props (flujo unidireccional)', () => {
    const frozenPkg = Object.freeze(createSamplePackage({ status: 'IN_TRANSIT' }));
    const onStatusChange = vi.fn();

    render(
      <PackageCard packageData={frozenPkg} onStatusChange={onStatusChange} />,
    );

    fireEvent.click(screen.getByTestId('inspect-button'));

    expect(frozenPkg.status).toBe('IN_TRANSIT');
    expect(onStatusChange).toHaveBeenCalledWith({
      id: frozenPkg.id,
      newStatus: 'INSPECTED',
    });
  });

  it('expone nombres accesibles descriptivos en los botones solo-icono (WCAG 4.1.2)', () => {
    const pkg = createSamplePackage({ trackingCode: 'LTK-4092-ES' });
    const onStatusChange = vi.fn();

    render(<PackageCard packageData={pkg} onStatusChange={onStatusChange} />);

    expect(
      screen.getByLabelText('Marcar paquete LTK-4092-ES como inspeccionado'),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Marcar paquete LTK-4092-ES como rechazado'),
    ).toBeInTheDocument();
  });
});
