import DOMPurify from "dompurify";
import {useParams} from "react-router-dom";
import {Skeleton} from "@/components/ui/skeleton";
import {BackButton} from "@/components/common/BackButton";
import NotFound from "@/features/NotFound";
import {BLOG_STATUS} from "@/constants/blog.constants";
import StatusBadge from "@/components/common/StatusBadge";
import SEO from "@/common/SEO";
import {APP_NAME} from "@/utils/Utils";
import BlogArticleContent from "./BlogArticleContent";
import {useBlogByTitle} from "./hooks/useBlogs";

const BlogDetails = () => {
    const {title} = useParams();
    const {data: post, isLoading, isError} = useBlogByTitle(title);

    if (isLoading) {
        return (
            <div className="bg-slate-50 min-h-screen">
                <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
                    <Skeleton className="h-8 w-32 mb-6"/>
                    <Skeleton className="h-10 w-3/4 mb-4"/>
                    <Skeleton className="h-5 w-48 mb-8"/>
                    <Skeleton className="h-[360px] w-full mb-8 rounded-xl"/>
                    <div className="space-y-4">
                        <Skeleton className="h-4 w-full"/>
                        <Skeleton className="h-4 w-full"/>
                        <Skeleton className="h-4 w-5/6"/>
                    </div>
                </div>
            </div>
        );
    }

    if (isError || !post) {
        return <NotFound/>;
    }

    const plainSummary = DOMPurify.sanitize(post.content || "", {ALLOWED_TAGS: []}).slice(0, 160);

    return (
        <div className="bg-slate-50 min-h-screen">
            <article className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8">
                <SEO
                    title={post?.title ? `${post.title} | ${APP_NAME} Blog` : `Blog | ${APP_NAME}`}
                    description={plainSummary || `Read this article on ${APP_NAME}.`}
                    canonicalUrl={`/blogs/${title}`}
                    ogImage={post?.imageUrl}
                    ogType="article"
                    schema={{
                        "@context": "https://schema.org",
                        "@type": "BlogPosting",
                        headline: post.title,
                        image: post.imageUrl ? [post.imageUrl] : [],
                        datePublished: post.publishedAt || post.createdAt,
                        author: {
                            "@type": "Person",
                            name: post.author || `${APP_NAME} Team`,
                        },
                        description: plainSummary,
                    }}
                />

                <div className="mb-4">
                    <BackButton url="/blogs" label="Back to News"/>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-10">
                    <header className="mb-6">
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                            <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight leading-tight break-words min-w-0">
                                {post.title}
                            </h1>
                            {post.status === BLOG_STATUS.DRAFT && (
                                <StatusBadge variant="amber" className="h-fit mt-1">
                                    Draft Preview
                                </StatusBadge>
                            )}
                        </div>
                    </header>

                    <BlogArticleContent
                        post={post}
                        metaClassName="gap-6 mb-6"
                        imageWrapperClassName="mb-6 rounded-xl overflow-hidden border border-slate-200"
                        imageClassName="w-full h-auto object-cover max-h-[500px]"
                        proseClassName="text-base"
                    />
                </div>
            </article>
        </div>
    );
};

export default BlogDetails;
