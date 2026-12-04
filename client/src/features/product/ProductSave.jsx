import {useEffect, useState} from "react";
import {Link, useNavigate, useParams} from "react-router-dom";
import {useForm, Controller} from "react-hook-form";
import {zodResolver} from "@hookform/resolvers/zod";
import * as z from "zod";
import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";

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

import FormField from "@/components/common/FormField";
import MultiImageInput from "@/components/common/MultiImageInput";
import InputError from "@/components/common/InputError";
import PageLoadingOverlay from "@/components/common/pageLoadingOverlay/PageLoadingOverlay";
import {ButtonLoading} from "@/components/common/ButtonLoading";
import {MultiSelect} from "@/components/common/MultiSelect.jsx";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {TOAST_TYPE} from "@/constants/app.constants";
import {PRODUCT_STATUS} from "@/constants/product.constants";
import {toastify} from "@/common/toastify.js";
import {compressImages} from "@/utils/ImageUtils";
import {useUploadProgress} from "@/hooks/useUploadProgress";
import UploadProgress from "@/components/common/UploadProgress";
import {queryKeys} from "@/services/reactQuery/queryKeys";
import {useProductCategories} from "./hooks/useProducts";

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

const fetchProduct = async (id) => {
    const response = await AuthenticatedAxios.get(`/products/${id}/edit`);
    return response.data.data;
};

const createProduct = async (formData, onUploadProgress) => {
    const response = await AuthenticatedAxios.post("/products", formData, {
        headers: {'Content-Type': 'multipart/form-data'},
        timeout: 12000,
        onUploadProgress,
    });

    return response.data.data;
};

const updateProduct = async (id, formData, onUploadProgress) => {
    const response = await AuthenticatedAxios.put(`/products/${id}`, formData, {
        headers: {'Content-Type': 'multipart/form-data'},
        timeout: 1000 * 60 * 5,
        onUploadProgress,
    });

    return response.data.data;
};

const ProductSave = () => {
    const {id} = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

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
        isFetching: isCategoriesLoading,
        isError: isCategoriesError,
        error: categoriesError,
    } = useProductCategories();

    const {
        data: product,
        isLoading: isProductLoading,
        isError: isProductError,
        error: productError,
    } = useQuery({
        queryKey: queryKeys.products.edit(id),
        queryFn: () => fetchProduct(id),
        enabled: isEditPage && !!id,
    });

    const getFormData = async (data) => {
        const formData = new FormData();

        Object.entries(data).forEach(([key, value]) => {
            if (Array.isArray(value)) {
                value.forEach((item) => formData.append(key, item));
            } else {
                formData.append(key, value ?? "");
            }
        });

        const compressedImages = await compressImages(newImages);
        compressedImages.forEach((file) => {
            formData.append("images", file);
        });

        return formData;
    }

    const productMutation = useMutation({
        mutationFn: async (data) => {
            resetProgress();
            const formData = await getFormData(data);

            if (isEditPage) {
                await updateProduct(id, formData, onUploadProgress);
                return {id, isNew: false};
            } else {
                const productId = await createProduct(formData, onUploadProgress);
                return {id: productId, isNew: true};
            }
        },
        onSuccess: async (result) => {
            toastify(TOAST_TYPE.SUCCESS, `Product ${result.isNew ? 'created' : 'updated'} successfully`);

            await queryClient.invalidateQueries({queryKey: queryKeys.products.all});

            if (result.isNew) {
                reset();
                setExistingImages([]);
                setNewImages([]);
                setResetImagesKey(Date.now());
            }
            navigate(`/products/${result.id}`, {replace: true});
        },
        onError: (error) => {
            handleErrors(error, setError);
        }
    });

    const onSubmit = (data) => {
        productMutation.mutate(data);
    };

    useEffect(() => {
        if (!product) return;

        setExistingImages(product.images);

        reset({
            name: product.name,
            description: product.description,
            price: product.price,
            status: product.status || PRODUCT_STATUS.AVAILABLE,
            categoryIds: product.categories?.map(c => String(c.id)) || [],
            keptImageIds: product.images?.map(img => img.id) || [],
        });
    }, [product, reset]);

    useEffect(() => {
        if (!isCategoriesError) return;

        toastify(TOAST_TYPE.ERROR, "Failed to show categories");
    }, [isCategoriesError, categoriesError]);

    useEffect(() => {
        if (!isProductError) return;

        toastify(TOAST_TYPE.ERROR, "Failed to show product");
    }, [isProductError, productError]);

    return (
        <>
            {(isCategoriesLoading || isProductLoading) && <PageLoadingOverlay/>}

            <div className="min-h-screen flex items-center justify-center px-4 py-8">
                <Card className="w-full max-w-[550px]">
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <CardHeader>
                            <CardTitle>
                                {!isEditPage ? "Create" : "Edit"} Product
                            </CardTitle>

                            <CardDescription>
                                {!isEditPage ? "Add new" : "Edit"} product by filling out the information below
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="space-y-4">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <MultiImageInput
                                key={resetImagesKey}
                                existingImages={existingImages}
                                onExistingImagesChange={(images) => {
                                    setExistingImages(images);

                                    setValue(
                                        "keptImageIds",
                                        images.map((img) => img.id)
                                    );
                                }}
                                onImagesChange={setNewImages}
                                maxImages={MAX_IMAGES}
                                errors={errors}
                                setError={setError}
                                isRequired={true}
                            />
                            <InputError errors={errors} field="keptImageIds"/>

                            <FormField label="Name" field="name" errors={errors} required>
                                <Input {...register("name")} />
                            </FormField>

                            <FormField label="Description" field="description" errors={errors} required>
                                <Textarea {...register("description")} />
                            </FormField>

                            <FormField label="Price" field="price" errors={errors} required>
                                <Input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    {...register("price")}
                                />
                            </FormField>

                            <FormField label="Status" field="status" errors={errors}>
                                <Controller
                                    name="status"
                                    control={control}
                                    render={({field}) => (
                                        <Select value={field.value} onValueChange={field.onChange}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select status"/>
                                            </SelectTrigger>
                                            <SelectContent>
                                                {Object.values(PRODUCT_STATUS).map((statusLabel) => (
                                                    <SelectItem key={statusLabel} value={statusLabel}>
                                                        {statusLabel}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                            </FormField>

                            <FormField label="Categories" field="categoryIds" errors={errors} required>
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
                                        />
                                    )}
                                />
                            </FormField>
                            <InputError errors={errors} field="categories"/>
                        </CardContent>

                        <CardFooter className="flex flex-col gap-4">
                            <UploadProgress progress={progress}/>

                            {productMutation.isPending ? (
                                <ButtonLoading/>
                            ) : (
                                <Button
                                    type="submit"
                                    className="w-full"
                                >
                                    Save
                                </Button>
                            )}

                            <Link
                                to="/products"
                                className="text-xs text-blue-600"
                            >
                                Back to list
                            </Link>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </>
    );
};

export default ProductSave;
