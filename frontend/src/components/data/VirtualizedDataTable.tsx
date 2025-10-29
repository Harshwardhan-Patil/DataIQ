import React, { useRef, useMemo } from 'react';
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    flexRender,
    type ColumnDef,
    type Column,
    type CellContext
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';

interface ColumnProfile {
    name: string;
    data_type: string;
}

interface VirtualizedDataTableProps {
    data: any[];
    columns: ColumnProfile[];
    globalFilter: string;
    onGlobalFilterChange: (value: string) => void;
}

// Memoized cell component
const TableCell = React.memo<{ value: any }>(({ value }) => {
    return value != null ? (
        <span className="truncate block" title={String(value)}>
            {String(value)}
        </span>
    ) : (
        <span className="text-gray-400 italic">null</span>
    );
});

TableCell.displayName = 'TableCell';

// Helper function
const getDataTypeColor = (dataType: string) => {
    switch (dataType.toLowerCase()) {
        case 'string':
        case 'object':
            return 'bg-blue-100 text-blue-800';
        case 'int64':
        case 'float64':
        case 'number':
            return 'bg-green-100 text-green-800';
        case 'datetime':
        case 'date':
            return 'bg-purple-100 text-purple-800';
        case 'bool':
        case 'boolean':
            return 'bg-yellow-100 text-yellow-800';
        default:
            return 'bg-gray-100 text-gray-800';
    }
};

export const VirtualizedDataTable: React.FC<VirtualizedDataTableProps> = ({
    data,
    columns: columnProfiles,
    globalFilter,
    onGlobalFilterChange,
}) => {
    const tableContainerRef = useRef<HTMLDivElement>(null);

    // Create column definitions
    const columns = useMemo<ColumnDef<any>[]>(() => {
        return columnProfiles.map((col) => ({
            accessorKey: col.name,
            header: ({ column }: { column: Column<any, unknown> }) => (
                <div className="flex flex-col gap-1 min-w-[120px]">
                    <button
                        onClick={() => column.toggleSorting()}
                        className="flex items-center gap-1 hover:text-blue-600 transition-colors"
                    >
                        <span className="font-semibold truncate">{col.name}</span>
                        {column.getIsSorted() === 'asc' && <ArrowUp className="h-3 w-3" />}
                        {column.getIsSorted() === 'desc' && <ArrowDown className="h-3 w-3" />}
                        {!column.getIsSorted() && <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </button>
                    <span className={`text-xs px-2 py-0.5 rounded w-fit ${getDataTypeColor(col.data_type)}`}>
                        {col.data_type}
                    </span>
                </div>
            ),
            cell: ({ getValue }: CellContext<any, unknown>) => <TableCell value={getValue()} />,
            size: 150,
            minSize: 100,
            maxSize: 400,
        }));
    }, [columnProfiles]);

    // Create table instance
    const table = useReactTable({
        data,
        columns,
        state: {
            globalFilter,
        },
        onGlobalFilterChange,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        enableColumnResizing: true,
        columnResizeMode: 'onChange',
    });

    const { rows } = table.getRowModel();

    // Virtual scrolling
    const rowVirtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: () => tableContainerRef.current,
        estimateSize: () => 45,
        overscan: 5,
    });

    const virtualRows = rowVirtualizer.getVirtualItems();
    const totalSize = rowVirtualizer.getTotalSize();

    const paddingTop = virtualRows.length > 0 ? virtualRows[0]?.start || 0 : 0;
    const paddingBottom =
        virtualRows.length > 0 ? totalSize - (virtualRows[virtualRows.length - 1]?.end || 0) : 0;

    return (
        <div ref={tableContainerRef} className="flex-1 overflow-auto" style={{ contain: 'strict' }}>
            <table className="w-full border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                    {table.getHeaderGroups().map((headerGroup) => (
                        <tr key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                                <th
                                    key={header.id}
                                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r border-gray-200"
                                    style={{ width: header.getSize() }}
                                >
                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                </th>
                            ))}
                        </tr>
                    ))}
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                    {paddingTop > 0 && (
                        <tr>
                            <td style={{ height: `${paddingTop}px` }} />
                        </tr>
                    )}
                    {virtualRows.map((virtualRow) => {
                        const row = rows[virtualRow.index];
                        return (
                            <tr key={row.id} className="hover:bg-gray-50">
                                {row.getVisibleCells().map((cell) => (
                                    <td
                                        key={cell.id}
                                        className="px-4 py-3 text-sm text-gray-900 border-r border-gray-200"
                                        style={{ maxWidth: cell.column.getSize() }}
                                    >
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </td>
                                ))}
                            </tr>
                        );
                    })}
                    {paddingBottom > 0 && (
                        <tr>
                            <td style={{ height: `${paddingBottom}px` }} />
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
};

VirtualizedDataTable.displayName = 'VirtualizedDataTable';