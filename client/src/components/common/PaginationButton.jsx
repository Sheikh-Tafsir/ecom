import React, { useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
} from "@/components/ui/pagination";
import { FIRST_PAGE, getQueryString } from "@/utils/PaginationUtils";
import { cn } from "@/lib/utils";

const clamp = (value, min, max) =>
    Math.min(Math.max(value, min), max);

const PaginationButton = ({ totalPages = 0, className }) => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const queryParams = Object.fromEntries(searchParams.entries());

    const currentPage = useMemo(() => {
        const page = Number(queryParams.page);
        return clamp(
            Number.isNaN(page) ? FIRST_PAGE : page,
            FIRST_PAGE,
            totalPages || FIRST_PAGE
        );
    }, [queryParams.page, totalPages]);

    const canRender = totalPages > 1;

    const goToPage = useCallback(
        (page) => {
            if (!canRender) return;

            const nextPage = clamp(page, FIRST_PAGE, totalPages);

            navigate(
                getQueryString({
                    ...queryParams,
                    page: nextPage,
                })
            );
        },
        [navigate, queryParams, totalPages, canRender]
    );

    if (!canRender) return null;

    const isFirst = currentPage == FIRST_PAGE;
    const isLast = currentPage == totalPages;

    const PageButton = ({ page, active = false }) => (
        <PaginationItem>
            <Button
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-current={active ? "page" : undefined}
                onClick={() => !active && goToPage(page)}
                className={cn(
                    "min-w-9 h-9 px-3 rounded-lg",
                    !active && "border-slate-200 text-slate-700 hover:bg-slate-50"
                )}
            >
                {page}
            </Button>
        </PaginationItem>
    );

    return (
        <Pagination className={cn("mt-6", className)}>
            <PaginationContent className="flex-wrap justify-center gap-1.5">
                <PaginationItem>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => goToPage(currentPage - 1)}
                        disabled={isFirst}
                        className="h-9 px-3 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        <ChevronLeft className="w-4 h-4 mr-1" />
                        Previous
                    </Button>
                </PaginationItem>

                {currentPage > FIRST_PAGE && (
                    <>
                        <PageButton page={FIRST_PAGE} />
                        {currentPage > FIRST_PAGE + 1 && (
                            <PaginationItem>
                                <PaginationEllipsis />
                            </PaginationItem>
                        )}
                    </>
                )}

                {currentPage > FIRST_PAGE + 1 && (
                    <PageButton page={currentPage - 1} />
                )}

                <PageButton page={currentPage} active />

                {currentPage < totalPages && (
                    <PageButton page={currentPage + 1} />
                )}

                {currentPage < totalPages - 1 && (
                    <>
                        {currentPage + 2 < totalPages && (
                            <PaginationItem>
                                <PaginationEllipsis />
                            </PaginationItem>
                        )}
                        <PageButton page={totalPages} />
                    </>
                )}

                <PaginationItem>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => goToPage(currentPage + 1)}
                        disabled={isLast}
                        className="h-9 px-3 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        Next
                        <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
};

export default React.memo(PaginationButton);