import React, {useEffect, useRef, useState} from "react";
import DOMPurify from 'dompurify';
import {X} from "lucide-react";

import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import StaredLabel from "./StaredLabel";
import InputError from "@/components/common/InputError";

import {
    handleClientSideError,
} from "@/utils/ErrorUtils";
import {
    MAX_FILE_SIZE,
    ONE_MB,
} from "@/utils/Utils";
import {Label} from "@/components/ui/label.jsx";

const ImageInput = ({
                        existingImage,
                        onExistingImageChange,
                        onImageChange,
                        errors,
                        error,
                        setError,
                        label = "Image",
                        isRequired = false,
                        disabled = true
                    }) => {
    const resolvedErrors = errors || error;

    const inputRef = useRef(null);

    const [image, setImage] = useState(null);

    useEffect(() => {
        return () => {
            if (image?.previewUrl) {
                URL.revokeObjectURL(image.previewUrl);
            }
        };
    }, [image]);

    const handleChange = (e) => {
        const file = e.target.files?.[0];

        if (!file) return;

        if (file.size > MAX_FILE_SIZE) {
            handleClientSideError(
                "image",
                `Maximum ${MAX_FILE_SIZE / ONE_MB}MB file is allowed`,
                setError
            );
            return;
        }

        if (image?.previewUrl) {
            URL.revokeObjectURL(image.previewUrl);
        }

        setImage({
            file,
            previewUrl: URL.createObjectURL(file) || null,
        });
        onImageChange(file);
        onExistingImageChange(null)

        e.target.value = "";
    };

    const removeUploadedImage = () => {
        setImage(null);
        onImageChange(null);
    };

    return (
        <div className="space-y-2">
            {isRequired ? (
                <StaredLabel label={label} field={disabled ? undefined : "image"}/>
            ) : (
                <Label htmlFor={disabled ? undefined : "image"} className="text-xs font-medium text-slate-700 block">
                    {label}
                </Label>
            )}

            <Input
                id="image"
                ref={inputRef}
                type="file"
                accept="image/*"
                disabled={disabled}
                className="hidden"
                onChange={handleChange}
            />
            {!disabled &&
                <Button
                    type="button"
                    variant="outline"
                    className="w-full h-10 rounded-lg border-slate-200"
                    onClick={() => inputRef.current?.click()}
                >
                    Upload Image
                </Button>
            }
            {!image && existingImage &&
                <div className="relative inline-block">
                    <img
                        src={DOMPurify.sanitize(existingImage)}
                        alt=""
                        className="w-[120px] h-[120px] object-cover rounded-lg border border-slate-200"
                    />

                    {!disabled &&
                        <Button
                            type="button"
                            size="icon"
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full"
                            onClick={() =>
                                onExistingImageChange(null)
                            }
                        >
                            <X size={14}/>
                        </Button>
                    }
                </div>
            }

            {image &&
                <div className="space-y-2">
                    <div className="relative inline-block">
                        <img
                            src={image.previewUrl}
                            alt=""
                            className="w-[120px] h-[120px] object-cover rounded-lg border border-slate-200"
                        />

                        <Button
                            type="button"
                            size="icon"
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full"
                            onClick={() => removeUploadedImage()}
                        >
                            <X size={14}/>
                        </Button>
                    </div>
                    <p className="text-xs text-slate-500 font-medium truncate max-w-[200px]" title={image.file.name}>
                        {image.file.name}
                    </p>
                </div>}

            <InputError errors={resolvedErrors} field="image"/>
        </div>
    );
};

export default React.memo(ImageInput);