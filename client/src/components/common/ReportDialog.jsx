import {useState} from "react";
import {Download} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {APP_MODULE, TOAST_TYPE} from "@/constants/app.constants";
import {AuthenticatedAxios} from "@/services/http/Axios";
import {toastify} from "@/common/toastify.js";
import InputError from "./InputError";
import FormField from "./FormField";
import {ButtonLoading} from "./ButtonLoading";
import {GLOBAL_ERROR, handleErrors} from "@/utils/ErrorUtils";
import {useForm} from "react-hook-form";
import {z} from "zod";
import {zodResolver} from "@hookform/resolvers/zod";

const today = new Date();
today.setHours(23, 59, 59, 999);

const dateSchema = z.preprocess((arg) => {
    if (arg instanceof Date && isNaN(arg.getTime())) return null;
    return arg;
}, z.date().nullable().optional());

const ReportSchema = z.object({
    fromDate: dateSchema,
    toDate: dateSchema,
})
    .refine(
        (data) => !data.fromDate || data.fromDate <= today,
        {
            message: "From Date cannot be in the future",
            path: ["fromDate"],
        }
    )
    .refine(
        (data) => !data.toDate || data.toDate <= today,
        {
            message: "To Date cannot be in the future",
            path: ["toDate"],
        }
    )
    .refine(
        (data) =>
            !data.fromDate ||
            !data.toDate ||
            data.fromDate <= data.toDate,
        {
            message: "From Date cannot be greater than To Date",
            path: ["toDate"],
        }
    );

export function ReportDialog({module = APP_MODULE.USER, trigger}) {
    const [open, setOpen] = useState(false);

    const {
        register,
        handleSubmit,
        setError,
        reset,
        formState: {errors, isSubmitting},
    } = useForm({
        resolver: zodResolver(ReportSchema),
        defaultValues: {
            fromDate: null,
            toDate: null,
        }
    });

    const handleDownload = async (data) => {
        try {
            const payload = {
                module,
                fromDate: data.fromDate ? data.fromDate.toISOString().split("T")[0] : null,
                toDate: data.toDate ? data.toDate.toISOString().split("T")[0] : null,
            };

            const response = await AuthenticatedAxios.post("/reports", payload, {
                responseType: "blob",
            });

            const disposition = response.headers["content-disposition"];
            let filename = `report_${module.toLowerCase()}_${payload.fromDate || "start"}_to_${payload.toDate || "end"}.csv`;

            if (disposition && disposition.includes("filename=")) {
                const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                const matches = filenameRegex.exec(disposition);
                if (matches != null && matches[1]) {
                    filename = matches[1].replace(/['"]/g, "");
                }
            }

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

            toastify(TOAST_TYPE.SUCCESS, "Report ready for download");

            reset();
            setOpen(false);
        } catch (error) {
            if (error.response?.data instanceof Blob && error.response.data.type == "application/json") {
                const text = await error.response.data.text();
                const errorData = JSON.parse(text);
                // Wrap in a fake axios error structure so handleErrors can process it
                handleErrors({response: {data: errorData}}, setError);
            }

            toastify(TOAST_TYPE.ERROR, "Failed to download report");
        }
    };

    return (
        <Dialog open={open} onOpenChange={(val) => {
            setOpen(val);
            if (!val) reset();
        }}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button type="button" variant="outline" className="h-10 rounded-lg border-slate-200 bg-white hover:bg-slate-50 gap-2">
                        <Download className="h-4 w-4"/>
                        Generate Report
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="w-[calc(100%-2rem)] sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
                <form onSubmit={handleSubmit(handleDownload)}>
                    <DialogHeader>
                        <DialogTitle>Generate {module} Report</DialogTitle>
                        <DialogDescription>
                            Select the date range for the report.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <InputError errors={errors} field={GLOBAL_ERROR}/>

                        <FormField label="From Date" field="fromDate" errors={errors}>
                            <Input
                                id="fromDate"
                                type="date"
                                aria-invalid={Boolean(errors.fromDate)}
                                {...register("fromDate", {
                                    valueAsDate: true,
                                })}
                            />
                        </FormField>
                        <FormField label="To Date" field="toDate" errors={errors}>
                            <Input
                                id="toDate"
                                type="date"
                                aria-invalid={Boolean(errors.toDate)}
                                {...register("toDate", {
                                    valueAsDate: true,
                                })}
                            />
                        </FormField>
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isSubmitting}
                            onClick={() => setOpen(false)}
                        >
                            Cancel
                        </Button>
                        {isSubmitting ? (
                            <ButtonLoading label="Generating..."/>
                        ) : (
                            <Button type="submit">
                                Download CSV
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
