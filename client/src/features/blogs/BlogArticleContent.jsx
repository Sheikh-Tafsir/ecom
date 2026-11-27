import DOMPurify from 'dompurify';
import { User, Calendar } from 'lucide-react';
import { formatDate } from '@/utils/DateUtils';
import StatusBadge from '@/components/common/StatusBadge';
import { BLOG_STATUS } from '@/constants/blog.constants';

const SANITIZE_OPTIONS = {
    FORCE_BODY: true,
    RETURN_DOM_FRAGMENT: false,
    USE_PROFILES: { html: true },
};

/**
 * Shared blog article body (metadata, cover image, and sanitized HTML content)
 * used by both BlogDetails and the admin BlogTable preview dialog.
 */
const BlogArticleContent = ({
    post,
    metaClassName = 'mb-6',
    imageWrapperClassName = 'mb-6 rounded-xl overflow-hidden shadow-lg',
    imageClassName = 'w-full h-auto object-cover max-h-[400px]',
    proseClassName = '',
    showStatus = false,
}) => (
    <>
        <div className={`flex flex-wrap items-center gap-4 text-sm font-bold text-slate-400 uppercase tracking-widest ${metaClassName}`}>
            <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />
                {post.author || 'Admin'}
            </div>
            <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                {formatDate(post.publishedAt || post.createdAt)}
            </div>
            {showStatus && (
                <StatusBadge variant={post.status === BLOG_STATUS.PUBLISHED ? 'emerald' : 'amber'}>
                    {post.status}
                </StatusBadge>
            )}
        </div>

        {post.imageUrl && (
            <div className={imageWrapperClassName}>
                <img
                    src={post.imageUrl}
                    alt={post.title}
                    className={imageClassName}
                />
            </div>
        )}

        <div
            className={`prose prose-slate max-w-none break-words overflow-x-auto
            prose-headings:font-bold prose-headings:tracking-tight prose-a:text-blue-600
            font-medium text-slate-700 leading-relaxed
            [&_ul]:list-disc [&_ul]:ml-6 [&_ul]:mb-4 [&_ul]:space-y-2
            [&_ol]:list-decimal [&_ol]:ml-6 [&_ol]:mb-4 [&_ol]:space-y-2
            [&_li]:pl-1
            [&_h2]:text-2xl [&_h2]:mt-8 [&_h2]:mb-4
            [&_h3]:text-xl [&_h3]:mt-6 [&_h3]:mb-3
            [&_p]:mb-4 ${proseClassName}`}
            dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(post.content, SANITIZE_OPTIONS),
            }}
        />
    </>
);

export default BlogArticleContent;
