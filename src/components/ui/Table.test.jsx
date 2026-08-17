import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Table from './Table';

describe('Table', () => {
  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'status', header: 'Status', render: (r) => r.status.toUpperCase() },
  ];

  it('renders the empty message when there are no rows', () => {
    render(<Table columns={columns} rows={[]} emptyMessage="Nothing here" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('renders row cells, including custom render functions', () => {
    render(<Table columns={columns} rows={[{ id: '1', name: 'Asha Verma', status: 'active' }]} />);
    expect(screen.getByText('Asha Verma')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });

  it('calls onRowClick with the clicked row', () => {
    const onRowClick = vi.fn();
    render(<Table columns={columns} rows={[{ id: '1', name: 'Asha Verma', status: 'active' }]} onRowClick={onRowClick} />);
    fireEvent.click(screen.getByText('Asha Verma'));
    expect(onRowClick).toHaveBeenCalledWith({ id: '1', name: 'Asha Verma', status: 'active' });
  });
});
