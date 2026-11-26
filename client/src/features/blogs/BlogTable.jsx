import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Eye, Pencil, Trash2, ExternalLink } from 'lucide-react';
import { formatDate } from '@/utils/DateUtils';
import { text } from '@/utils/DisplayUtils';
import StatusBadge from '@/components/common/StatusBadge';
import {BLOG_STATUS} from "@/constants/blog.constants";
import BlogArticleContent from './BlogArticleContent';

const BlogTable = ({ posts, handleEdit, deleteMutation }) => {
    const navigate = useNavigate();
    const [previewPost, setPreviewPost] = useState(null);

    return (
        <>
            <Table>
                <TableHeader>
                    <TableRow className="bg-slate-50">
                        <TableHead className="font-bold uppercase tracking-widest text-xs py-4 px-6">Title</TableHead>
                        <TableHead className="font-bold uppercase tracking-widest text-xs py-4 px-6">Author</TableHead>
                        <TableHead className="font-bold uppercase tracking-widest text-xs py-4 px-6">Date</TableHead>
                        <TableHead className="font-bold uppercase tracking-widest text-xs py-4 px-6 text-center">Status</TableHead>
                        <TableHead className="font-bold uppercase tracking-widest text-xs py-4 px-6 text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {posts?.map((post) => (
                        <TableRow key={post.id} className="hover:bg-slate-50 transition-colors">
                            <TableCell className="px-6 py-4">
                                <div className="flex flex-col">
                                    <span className="font-bold text-slate-900 line-clamp-1">{text(post.title, "Untitled")}</span>
                                </div>
                            </TableCell>
                            <TableCell className="px-6 py-4">
                                <span className="font-medium text-slate-600">{text(post.author, "Admin")}</span>
                            </TableCell>
                            <TableCell className="px-6 py-4">
                                <span className="text-xs font-bold text-slate-500">{formatDate(post.publishedAt || post.createdAt)}</span>
                            </TableCell>
                            <TableCell className="px-6 py-4 text-center">
                                <StatusBadge variant={post.status === BLOG_STATUS.PUBLISHED ? 'emerald' : 'amber'}>
                                    {post.status}
                                </StatusBadge>
                            </TableCell>
                            <TableCell className="px-6 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                    <Button variant="outline" size="icon" className="h-9 w-9 text-slate-600 hover:bg-slate-50" onClick={() => setPreviewPost(post)}>
                                        <Eye className="w-4 h-4" />
                                    </Button>
                                    <Button variant="outline" size="icon" className="h-9 w-9 text-blue-600 hover:bg-blue-50" onClick={() => handleEdit(post)}>
                                        <Pencil className="w-4 h-4" />
                                    </Button>
                                    <Button variant="outline" size="icon" className="h-9 w-9 text-red-600 hover:bg-red-50" onClick={() => {
                                        if(confirm("Are you sure you want to delete this post?")) {
                                            deleteMutation.mutate(post.id);
                                        }
                                    }}>
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>

            {/* Blog Preview Dialog */}
            <Dialog open={!!previewPost} onOpenChange={(open) => { if (!open) setPreviewPost(null); }}>
                <DialogContent className="sm:max-w-[800px] lg:max-w-[1000px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-bold tracking-tight text-slate-900">
                            {previewPost?.title}
                        </DialogTitle>
                    </DialogHeader>
                    {previewPost && (
                        <article className="mt-2">
                            <BlogArticleContent post={previewPost} showStatus />

                            <div className="mt-6 pt-4 border-t flex justify-end">
                                <Button
                                    onClick={() => { setPreviewPost(null); navigate(`/blogs/${encodeURIComponent(previewPost.title)}`); }}
                                    className="font-bold flex items-center gap-2"
                                >
                                    Read Full Post
                                    <ExternalLink className="w-4 h-4" />
                                </Button>
                            </div>
                        </article>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
};

export default BlogTable;
