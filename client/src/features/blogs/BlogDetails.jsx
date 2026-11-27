import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PublicAxios } from "@/services/http/Axios";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import NotFound from '@/features/NotFound';
import {BLOG_STATUS} from "@/constants/blog.constants";
import StatusBadge from '@/components/common/StatusBadge';
import SEO from "@/common/SEO";
import BlogArticleContent from './BlogArticleContent';

const getBlogByTitle = async (title) => {
    const response = await PublicAxios.get(`/blogs/${encodeURIComponent(title)}`);
    return response.data.data;
};

const BlogDetails = () => {
    const { title } = useParams();
    const navigate = useNavigate();

    const { data: post, isLoading, isError } = useQuery({
        queryKey: ['blogs', title],
        queryFn: () => getBlogByTitle(title),
        retry: false
    });

    if (isLoading) {
        return (
            <div className="container mx-auto py-10 px-4 max-w-4xl">
                <Skeleton className="h-8 w-32 mb-8" />
                <Skeleton className="h-12 w-3/4 mb-4" />
                <Skeleton className="h-6 w-48 mb-10" />
                <Skeleton className="h-[400px] w-full mb-10 rounded-xl" />
                <div className="space-y-4">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                </div>
            </div>
        );
    }

    if (isError || !post) {
        return <NotFound />;
    }

    return (
        <article className="container mx-auto py-10 px-4 max-w-4xl">
            <SEO
                title={post?.title ? `${post.title} | Aspire Blog` : "Blog | Aspire"}
                description={post?.summary || "Read this article on Aspire."}
                canonicalUrl={`/blogs/${title}`}
                ogImage={post?.coverImage}
                ogType="article"
                schema={post ? {
                    "@context": "https://schema.org",
                    "@type": "BlogPosting",
                    "headline": post.title,
                    "image": post.coverImage ? [post.coverImage] : [],
                    "datePublished": post.createdAt,
                    "author": {
                        "@type": "Person",
                        "name": post.author?.name || "Aspire Team"
                    },
                    "description": post.summary
                } : null}
            />
            <Button 
                variant="ghost" 
                className="mb-8 font-bold text-slate-500 hover:text-blue-600 p-0 hover:bg-transparent flex items-center gap-2 group"
                onClick={() => navigate('/blogs')}
            >
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> 
                Back to News
            </Button>

            <header className="mb-10">
                <div className="flex flex-wrap items-center gap-3 mb-4">
                    <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-slate-900 tracking-tighter leading-tight break-words min-w-0">
                        {post.title}
                    </h1>
                    {post.status === BLOG_STATUS.DRAFT && (
                        <StatusBadge variant="amber" className="h-fit mt-2">
                            Draft Preview
                        </StatusBadge>
                    )}
                </div>
            </header>

            <BlogArticleContent
                post={post}
                metaClassName="gap-6 mb-10"
                imageWrapperClassName="mb-10 rounded-2xl overflow-hidden shadow-2xl shadow-slate-200"
                imageClassName="w-full h-auto object-cover max-h-[500px]"
                proseClassName="text-lg"
            />
        </article>
    );
};

export default BlogDetails;
