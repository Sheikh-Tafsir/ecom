import {useState, useEffect} from "react";
import {useForm} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {FileText, Plus, SortAsc} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {toastify} from "@/common/toastify";
import {TOAST_TYPE} from "@/constants/app.constants";
import {BLOG_STATUS} from "@/constants/blog.constants";
import TableSkeleton from "@/components/common/TableSkeleton";
import {
    Table,
    TableBody,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import BlogForm from "./BlogForm";
import BlogTable from "./BlogTable";
import {useAdminBlogs, useBlogMutations} from "./hooks/useBlogs";

const blogSchema = z.object({
    title: z.string().min(1, "Title is required").max(255),
    content: z.string().min(1, "Content is required"),
    author: z.string().optional(),
    imageUrl: z.string().url("Must be a valid URL").or(z.string().length(0)).optional(),
    status: z.enum([BLOG_STATUS.DRAFT, BLOG_STATUS.PUBLISHED]).default(BLOG_STATUS.DRAFT),
});

const EMPTY_BLOG = {
    title: "",
    content: "",
    author: "",
    imageUrl: "",
    status: BLOG_STATUS.DRAFT,
};

const BLOG_SORTBY = [
    {label: "Newest First", value: "createdAt,DESC"},
    {label: "Oldest First", value: "createdAt,ASC"},
    {label: "Title: A-Z", value: "title,ASC"},
    {label: "Title: Z-A", value: "title,DESC"},
];

const BlogManager = () => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingPost, setEditingPost] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [sortBy, setSortBy] = useState(BLOG_SORTBY[0].value);

    const {register, handleSubmit, reset, control, setError, formState: {errors}} = useForm({
        resolver: zodResolver(blogSchema),
        defaultValues: EMPTY_BLOG,
    });

    const {data, isPending: isPageLoading, isFetching, isError} = useAdminBlogs({
        search: searchTerm,
        sort: sortBy,
    });

    const posts = data?.content || [];

    const handleClose = () => {
        setIsDialogOpen(false);
        setEditingPost(null);
        reset(EMPTY_BLOG);
    };

    const {saveBlogMutation, deleteBlogMutation} = useBlogMutations({
        setError,
        onSaveSuccess: handleClose,
    });

    useEffect(() => {
        if (isError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load blog posts");
        }
    }, [isError]);

    useEffect(() => {
        if (editingPost) {
            reset({
                title: editingPost.title,
                content: editingPost.content,
                author: editingPost.author || "",
                imageUrl: editingPost.imageUrl || "",
                status: editingPost.status,
            });
        } else {
            reset(EMPTY_BLOG);
        }
    }, [editingPost, reset]);

    const onSubmit = (formValues) => {
        saveBlogMutation.mutate({id: editingPost?.id, data: formValues});
    };

    const handleEdit = (post) => {
        setEditingPost(post);
        setIsDialogOpen(true);
    };

    return (
        <div className="bg-slate-50 min-h-screen">

            <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 py-6 md:py-8 space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight flex items-center gap-2.5">
                            <FileText className="w-6 h-6 text-blue-600"/>
                            Blog Management
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            Create, preview, and publish editorial storefront articles
                        </p>
                    </div>

                    <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
                        <Input
                            placeholder="Search blogs..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full md:w-64 h-10 rounded-lg border-slate-200 bg-white"
                        />

                        <Select value={sortBy} onValueChange={setSortBy}>
                            <SelectTrigger className="w-full md:w-52 h-10 rounded-lg border-slate-200 font-medium bg-white">
                                <div className="flex items-center gap-2">
                                    <SortAsc className="w-4 h-4"/>
                                    <SelectValue placeholder="Sort By"/>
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

                        <Dialog
                            open={isDialogOpen}
                            onOpenChange={(open) => {
                                if (!open) handleClose();
                                else setIsDialogOpen(true);
                            }}
                        >
                            <DialogTrigger asChild>
                                <Button
                                    type="button"
                                    onClick={() => setEditingPost(null)}
                                    className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 h-10 rounded-lg"
                                >
                                    <Plus className="w-4 h-4 mr-2"/> Write New Post
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[800px] lg:max-w-[1000px] max-h-[92vh] overflow-y-auto">
                                <DialogHeader>
                                    <DialogTitle className="text-lg font-semibold text-slate-900">
                                        {editingPost ? "Edit Blog Post" : "Create New Blog Post"}
                                    </DialogTitle>
                                </DialogHeader>
                                <BlogForm
                                    register={register}
                                    control={control}
                                    errors={errors}
                                    isPending={saveBlogMutation.isPending}
                                    editingPost={editingPost}
                                    onSubmit={handleSubmit(onSubmit)}
                                    onCancel={handleClose}
                                />
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
                    {(isPageLoading || (isFetching && posts.length === 0)) ? (
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-slate-50 border-b border-slate-200"/>
                            </TableHeader>
                            <TableBody>
                                <TableSkeleton columns={5} rows={5} cellClassName="px-6 py-4"/>
                            </TableBody>
                        </Table>
                    ) : posts.length === 0 ? (
                        <div className="py-16 text-center flex flex-col items-center gap-2 text-slate-500">
                            <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center mb-1">
                                <FileText className="w-5 h-5 text-slate-400"/>
                            </div>
                            <p className="text-sm font-medium text-slate-700">No blog posts found</p>
                            <p className="text-xs text-slate-500">Write a post or adjust your search filter</p>
                        </div>
                    ) : (
                        <BlogTable
                            posts={posts}
                            handleEdit={handleEdit}
                            deleteMutation={deleteBlogMutation}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default BlogManager;
