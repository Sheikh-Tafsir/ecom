import {useEffect, useState} from "react";
import {useNavigate, useParams} from "react-router-dom";
import {useForm, Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {PackagePlus} from "lucide-react";

import {Button} from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card.jsx";
import {Input} from "@/components/ui/input.jsx";
import {Textarea} from "@/components/ui/textarea";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {BackButton} from "@/components/common/BackButton";
import FormField from "@/components/common/FormField";
import FormCardSkeleton from "@/components/common/FormCardSkeleton";
import MultiImageInput from "@/components/common/MultiImageInput";
import InputError from "@/components/common/InputError";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {MultiSelect} from "@/components/common/MultiSelect.jsx";
import UploadProgress from "@/components/common/UploadProgress";

import {GLOBAL_ERROR} from "@/utils/ErrorUtils";
import {TOAST_TYPE} from "@/constants/app.constants";
import {PRODUCT_STATUS} from "@/constants/product.constants";
import {toastify} from "@/common/toastify.js";
import {CURRENCY_SYMBOL} from "@/utils/DisplayUtils";
import {useUploadProgress} from "@/hooks/useUploadProgress";
import {
    useProductCategories,
    useProductForEdit,
    useSaveProduct,
} from "./hooks/useProducts";

const MAX_IMAGES = 5;

const ProductSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters")
        .max(255, "Name cannot exceed 255 characters"),
    description: z.string().min(5, "Description must be at least 5 characters")
        .max(1023, "Description cannot exceed 1023 characters"),
    price: z.coerce.number().positive().min(1, "Price must be greater than 0"),
    status: z.string().optional(),
    categoryIds: z.array(z.string()).min(1, "Select at least one category"),
    keptImageIds: z.array(z.string()).optional(),
});

const ProductSave = () => {
    const {id} = useParams();
    const navigate = useNavigate();
    const isEditPage = Boolean(id);

    const [newImages, setNewImages] = useState([]);
    const [existingImages, setExistingImages] = useState([]);
    const [resetImagesKey, setResetImagesKey] = useState(Date.now());

    const {progress, onUploadProgress, resetProgress} = useUploadProgress();

    const {
        register,
        handleSubmit,
        reset,
        setValue,
        control,
        setError,
        formState: {errors},
    } = useForm({
        resolver: zodResolver(ProductSchema),
        defaultValues: {
            name: "",
            description: "",
            price: "",
            status: PRODUCT_STATUS.COMING_SOON,
            categoryIds: [],
            keptImageIds: [],
        },
    });

    const {
        data: categories = [],
        isPending: isCategoriesLoading,
        isError: isCategoriesError,
        error: categoriesError,
    } = useProductCategories();

    const {
        data: product,
        isPending: isProductLoading,
        isError: isProductError,
        error: productError,
    } = useProductForEdit(id);

    const productMutation = useSaveProduct({
        id,
        newImages,
        onUploadProgress,
        resetProgress,
        setError,
        onCreatedReset: () => {
            reset();
            setExistingImages([]);
            setNewImages([]);
            setResetImagesKey(Date.now());
        },
    });

    const onSubmit = (data) => {
        productMutation.mutate(data);
    };

    useEffect(() => {
        if (!product) return;

        setExistingImages(product.images || []);
        reset({
            name: product.name,
            description: product.description,
            price: product.price,
            status: product.status || PRODUCT_STATUS.AVAILABLE,
            categoryIds: product.categories?.map((c) => String(c.id)) || [],
            keptImageIds: product.images?.map((item) => item.id) || [],
        });
    }, [product, reset]);

    useEffect(() => {
        if (isCategoriesError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load categories");
        }
    }, [isCategoriesError, categoriesError]);

    useEffect(() => {
        if (isProductError) {
            toastify(TOAST_TYPE.ERROR, "Failed to load product");
        }
    }, [isProductError, productError]);

    if ((isCategoriesLoading && categories.length === 0) || (isEditPage && isProductLoading && !product)) {
        return (
            <FormCardSkeleton
                backUrl={isEditPage ? `/products/${id}` : "/products"}
                backLabel={isEditPage ? "Back to Product" : "Back to Products"}
                fields={5}
                maxWidthClass="max-w-5xl"
            />
        );
    }

    return (
        <div className="bg-slate-50 min-h-screen">
            <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-8 md:pt-4 md:pb-8 space-y-4">
                <BackButton url={isEditPage ? `/products/${id}` : "/products"} label={isEditPage ? "Back to Product" : "Back to Products"}/>

                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight">
                        {isEditPage ? "Edit Product" : "Add New Product"}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {isEditPage
                            ? "Update catalog imagery, pricing, categories, and availability"
                            : "Create a product listing with images, pricing, and categories"}
                    </p>
                </div>

                <Card className="border border-slate-200 shadow-sm rounded-xl overflow-hidden bg-white">
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader className="bg-slate-50 border-b border-slate-200 px-6 py-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white border border-slate-200 rounded-lg text-slate-700">
                                    <PackagePlus className="w-5 h-5"/>
                                </div>
                                <div>
                                    <CardTitle className="text-base font-semibold text-slate-900">
                                        Product Details
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500 mt-0.5">
                                        Up to {MAX_IMAGES} images supported
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-6 space-y-6">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <div className="grid lg:grid-cols-12 gap-8 items-start">
                                <div className="lg:col-span-5 space-y-2">
                                    <MultiImageInput
                                        key={resetImagesKey}
                                        existingImages={existingImages}
                                        onExistingImagesChange={(images) => {
                                            setExistingImages(images);
                                            setValue("keptImageIds", images.map((item) => item.id));
                                        }}
                                        onImagesChange={setNewImages}
                                        maxImages={MAX_IMAGES}
                                        errors={errors}
                                        setError={setError}
                                        isRequired={true}
                                    />
                                    <InputError errors={errors} field="keptImageIds"/>
                                </div>

                                <div className="lg:col-span-7 space-y-5">
                                    <FormField
                                        label="Product Name"
                                        field="name"
                                        errors={errors}
                                        required
                                    >
                                        <Input
                                            id="name"
                                            placeholder="e.g. Wireless Noise-Cancelling Headphones"
                                            aria-invalid={Boolean(errors.name)}
                                            className="h-10"
                                            {...register("name")}
                                        />
                                    </FormField>

                                    <FormField
                                        label="Description"
                                        field="description"
                                        errors={errors}
                                        required
                                    >
                                        <Textarea
                                            id="description"
                                            rows={5}
                                            placeholder="Describe key features, materials, and specifications..."
                                            aria-invalid={Boolean(errors.description)}
                                            {...register("description")}
                                        />
                                    </FormField>

                                    <div className="grid sm:grid-cols-2 gap-5">
                                        <FormField
                                            label={`Price (${CURRENCY_SYMBOL})`}
                                            field="price"
                                            errors={errors}
                                            required
                                        >
                                            <Input
                                                id="price"
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                placeholder="0.00"
                                                aria-invalid={Boolean(errors.price)}
                                                className="h-10"
                                                {...register("price")}
                                            />
                                        </FormField>

                                        <FormField
                                            label="Availability Status"
                                            field="status"
                                            errors={errors}
                                        >
                                            <Controller
                                                name="status"
                                                control={control}
                                                render={({field}) => (
                                                    <Select value={field.value} onValueChange={field.onChange}>
                                                        <SelectTrigger aria-invalid={Boolean(errors.status)} className="h-10">
                                                            <SelectValue placeholder="Select status"/>
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {Object.values(PRODUCT_STATUS)
                                                                .filter((statusLabel) => {
                                                                    if (!isEditPage) {
                                                                        return statusLabel !== PRODUCT_STATUS.DISCONTINUED && statusLabel !== PRODUCT_STATUS.AVAILABLE;
                                                                    }
                                                                    if (statusLabel === PRODUCT_STATUS.AVAILABLE && (product?.quantity ?? 0) <= 0) {
                                                                        return false;
                                                                    }
                                                                    return true;
                                                                })
                                                                .map((statusLabel) => (
                                                                    <SelectItem key={statusLabel} value={statusLabel}>
                                                                        {statusLabel}
                                                                    </SelectItem>
                                                                ))}
                                                        </SelectContent>
                                                    </Select>
                                                )}
                                            />
                                        </FormField>
                                    </div>

                                    <FormField
                                        label="Categories"
                                        field="categoryIds"
                                        errors={errors}
                                        required
                                    >
                                        <Controller
                                            name="categoryIds"
                                            control={control}
                                            render={({field}) => (
                                                <MultiSelect
                                                    options={categories.map((category) => ({
                                                        label: category.name,
                                                        value: String(category.id),
                                                    }))}
                                                    selected={field.value}
                                                    onChange={field.onChange}
                                                    placeholder="Select categories..."
                                                    className="min-h-10 rounded-lg border-slate-200"
                                                />
                                            )}
                                        />
                                    </FormField>
                                </div>
                            </div>
                        </CardContent>

                        <CardFooter className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-col gap-4">
                            <UploadProgress progress={progress}/>

                            <div className="w-full flex flex-wrap justify-end gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={productMutation.isPending}
                                    className="h-10 px-5 border-slate-200 text-slate-700 hover:bg-slate-100"
                                    onClick={() => navigate(isEditPage ? `/products/${id}` : "/products")}
                                >
                                    Cancel
                                </Button>

                                {productMutation.isPending ? (
                                    <ButtonLoading className="h-10 px-6"/>
                                ) : (
                                    <Button type="submit" className="h-10 px-6">
                                        {isEditPage ? "Save Changes" : "Create Product"}
                                    </Button>
                                )}
                            </div>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
};

export default ProductSave;
