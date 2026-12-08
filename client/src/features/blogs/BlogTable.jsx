import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {Button} from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {Eye, Pencil, ExternalLink} from "lucide-react";
import {AlertAction} from "@/components/common/AlertAction";
import {formatDate} from "@/utils/DateUtils";
import {text} from "@/utils/DisplayUtils";
import StatusBadge from "@/components/common/StatusBadge";
import {ALERT_TYPE} from "@/constants/app.constants";
import {BLOG_STATUS} from "@/constants/blog.constants";
import BlogArticleContent from "./BlogArticleContent";

const BlogTable = ({posts, handleEdit, deleteMutation}) => {
    const navigate = useNavigate();
    const [previewPost, setPreviewPost] = useState(null);

    return (
        <>
            <Table>
                <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50 transition-none border-b border-slate-200">
                        <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Title</TableHead>
                        <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Author</TableHead>
                        <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5">Date</TableHead>
                        <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-center">Status</TableHead>
                        <TableHead className="font-medium text-slate-600 text-xs py-3.5 px-5 text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {posts?.map((post) => (
                        <TableRow key={post.id} className="hover:bg-slate-50 border-b border-slate-100 transition-colors">
                            <TableCell className="px-5 py-3.5">
                                <span className="font-medium text-slate-900 line-clamp-1">{text(post.title, "Untitled")}</span>
                            </TableCell>
                            <TableCell className="px-5 py-3.5">
                                <span className="text-sm text-slate-600">{text(post.author, "Admin")}</span>
                            </TableCell>
                            <TableCell className="px-5 py-3.5">
                                <span className="text-sm text-slate-500">
                                    {formatDate(post.publishedAt || post.createdAt)}
                                </span>
                            </TableCell>
                            <TableCell className="px-5 py-3.5 text-center">
                                <StatusBadge variant={post.status === BLOG_STATUS.PUBLISHED ? "emerald" : "amber"}>
                                    {post.status}
                                </StatusBadge>
                            </TableCell>
                            <TableCell className="px-5 py-3.5 text-right">
                                <div className="flex justify-end gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={`Preview ${post.title}`}
                                        className="border-slate-200 text-slate-700 hover:bg-slate-100"
                                        onClick={() => setPreviewPost(post)}
                                    >
                                        <Eye className="w-4 h-4"/>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon-sm"
                                        aria-label={`Edit ${post.title}`}
                                        className="border-slate-200 text-slate-700 hover:text-blue-600 hover:bg-blue-50"
                                        onClick={() => handleEdit(post)}
                                    >
                                        <Pencil className="w-4 h-4"/>
                                    </Button>
                                    <AlertAction
                                        onConfirm={() => deleteMutation.mutate(post.id)}
                                        type={ALERT_TYPE.DELETE}
                                        description="Are you sure you want to delete this blog post?"
                                        icon={true}
                                    />
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>

            <Dialog open={!!previewPost} onOpenChange={(open) => { if (!open) setPreviewPost(null); }}>
                <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[800px] lg:max-w-[1000px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold text-slate-900">
                            {previewPost?.title}
                        </DialogTitle>
                        <DialogDescription className="sr-only">
                            Preview of the selected blog post
                        </DialogDescription>
                    </DialogHeader>
                    {previewPost && (
                        <article className="mt-2">
                            <BlogArticleContent post={previewPost} showStatus/>

                            <div className="mt-6 pt-4 border-t border-slate-200 flex justify-end">
                                <Button
                                    type="button"
                                    onClick={() => {
                                        const targetTitle = previewPost.title;
                                        setPreviewPost(null);
                                        navigate(`/blogs/${encodeURIComponent(targetTitle)}`);
                                    }}
                                    className="font-medium rounded-lg flex items-center gap-2"
                                >
                                    Read Full Post
                                    <ExternalLink className="w-4 h-4"/>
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
