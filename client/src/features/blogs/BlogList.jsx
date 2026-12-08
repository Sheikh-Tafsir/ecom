import {useEffect} from 'react';
import DOMPurify from 'dompurify';
import {useForm, Controller} from 'react-hook-form';
import {Card, CardContent, CardFooter, CardHeader, CardTitle} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import PaginationButton from '@/components/common/PaginationButton';
import {EmptyState} from '@/components/common/EmptyState';
import {formatDate} from '@/utils/DateUtils';
import {FIRST_PAGE} from '@/utils/PaginationUtils';
import {Search, SortAsc} from 'lucide-react';
import CardGridSkeleton from "@/components/common/CardGridSkeleton";
import ImageWithSkeleton from "@/components/common/ImageWithSkeleton";
import {cn} from "@/lib/utils";
import SEO from "@/common/SEO";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useListPage} from "@/hooks/useListPage";
import {getPublishedBlogs} from "./hooks/useBlogs";

const ALLOWED_SORT_FIELDS = new Set(["createdAt", "title"]);

const BLOG_SORTBY = [
    {label: "Newest First", value: "createdAt,DESC"},
    {label: "Oldest First", value: "createdAt,ASC"},
    {label: "Title: A-Z", value: "title,ASC"},
    {label: "Title: Z-A", value: "title,DESC"},
];

const BlogList = () => {
    const {
        items: posts,
        totalPages,
        filters,
        query: {isPending: isPostsPending, isFetching: isPostsFetching},
        updateQuery,
        navigate,
    } = useListPage({
        queryKey: (f) => queryKeys.blogs.list(f),
        queryFn: getPublishedBlogs,
        allowedSortFields: ALLOWED_SORT_FIELDS,
        extraFilters: (qp) => ({
            search: qp.search || "",
        }),
        errorMessage: "Failed to load articles",
    });

    const {search, sort} = filters;

    const {control, watch, reset} = useForm({
        defaultValues: {
            search: "",
            sort: BLOG_SORTBY[0].value,
        },
    });

    const watchedSearch = watch("search");

    // Sync form ← URL
    useEffect(() => {
        reset({search, sort});
    }, [search, sort, reset]);

    // Debounced search → URL
    useEffect(() => {
        const trimmed = watchedSearch.trim();
        if (trimmed == search) return;

        const timer = setTimeout(() => {
            updateQuery({
                search: trimmed || undefined,
                page: FIRST_PAGE,
            });
        }, 400);

        return () => clearTimeout(timer);
    }, [watchedSearch, search, updateQuery]);

    return (
        <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8 relative min-h-[600px]">
            <SEO
                title="News & Articles | Aspire Blog"
                description="Read our latest stories, shopping guides, announcements, and product insights from the Aspire team."
                canonicalUrl="/blogs"
                ogType="website"
            />
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        Latest News &amp; Articles
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">Stories, shopping guides, and product updates</p>
                </div>
                
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Controller
                            name="search"
                            control={control}
                            render={({field}) => (
                                <Input
                                    placeholder="Search articles..."
                                    className="pl-10 h-10 rounded-lg border-slate-200"
                                    {...field}
                                />
                            )}
                        />
                    </div>

                    <Controller
                        name="sort"
                        control={control}
                        render={({field}) => (
                            <Select
                                value={field.value}
                                onValueChange={(val) => {
                                    field.onChange(val);
                                    updateQuery({sort: val});
                                }}
                            >
                                <SelectTrigger className="w-full sm:w-48 h-10 rounded-lg border-slate-200 font-medium">
                                    <div className="flex items-center gap-2">
                                        <SortAsc className="w-4 h-4" />
                                        <SelectValue placeholder="Sort By" />
                                    </div>
                                </SelectTrigger>
                                <SelectContent>
                                    {BLOG_SORTBY.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                    />
                </div>
            </div>

            {(isPostsPending || (isPostsFetching && posts.length === 0)) ? (
                <CardGridSkeleton
                    count={8}
                    gridClassName="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-10"
                />
            ) : posts.length == 0 ? (
                <EmptyState
                    icon={Search}
                    title="No articles found"
                    description={search ? `No posts matched "${search}".` : "Check back later for new articles."}
                />
            ) : (
                <>
                    <div className={cn("grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-10 transition-opacity", isPostsFetching && "opacity-60 pointer-events-none")}>
                        {posts.map((post) => (
                            <Card key={post.id} className="overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-shadow rounded-xl group flex flex-col bg-white">
                                {post.imageUrl && (
                                    <ImageWithSkeleton
                                        src={post.imageUrl}
                                        alt={post.title}
                                        width={600}
                                        containerClassName="h-44 bg-slate-100"
                                        className="w-full h-full object-cover"
                                        loading="lazy"
                                    />
                                )}
                                <CardHeader className="flex-none pb-2">
                                    <div className="text-xs font-medium text-blue-600 mb-1.5">
                                        {formatDate(post.publishedAt || post.createdAt)}
                                    </div>
                                    <CardTitle className="text-lg font-semibold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2 leading-snug">
                                        {post.title}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="flex-grow">
                                    <p className="text-slate-600 line-clamp-3 text-sm leading-relaxed">
                                        {DOMPurify.sanitize(post.content, { ALLOWED_TAGS: [] })}
                                    </p>
                                </CardContent>
                                <CardFooter className="mt-auto pt-0">
                                    <Button 
                                        type="button"
                                        variant="link" 
                                        className="p-0 font-medium text-blue-600 text-xs hover:no-underline flex items-center gap-1.5 group/btn"
                                        onClick={() => navigate(`/blogs/${encodeURIComponent(post.title)}`)}
                                    >
                                        Read More 
                                        <span className="group-hover/btn:translate-x-0.5 transition-transform">→</span>
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                    <PaginationButton totalPages={totalPages} />
                </>
            )}
        </div>
    );
};

export default BlogList;
