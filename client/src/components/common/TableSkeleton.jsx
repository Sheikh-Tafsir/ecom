import {Skeleton} from "@/components/ui/skeleton";
import {TableCell, TableRow} from "@/components/ui/table";

/**
 * Reusable inline loading rows for tables during initial fetch and filters.
 */
export default function TableSkeleton({columns = 4, rows = 6, cellClassName = "px-5 py-4"}) {
    return Array.from({length: rows}).map((_, rowIndex) => (
        <TableRow key={rowIndex} className="border-b border-slate-100 hover:bg-transparent">
            {Array.from({length: columns}).map((__, colIndex) => (
                <TableCell key={colIndex} className={cellClassName}>
                    <Skeleton
                        className={
                            colIndex === columns - 1
                                ? "h-4 w-16 ml-auto"
                                : colIndex === 0
                                    ? "h-4 w-40"
                                    : "h-4 w-24"
                        }
                    />
                </TableCell>
            ))}
        </TableRow>
    ));
}
