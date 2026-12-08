import {cn} from "@/lib/utils";
import {Label} from "@/components/ui/label";

const InputReadOnly = ({label, value, className, children}) => {
    const content = (
        <div className={cn("min-h-10 rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2 flex items-center text-slate-800 text-sm break-words min-w-0", className)}>
            {children ?? value}
        </div>
    );

    if (!label) {
        return content;
    }

    return (
        <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-600">{label}</Label>
            {content}
        </div>
    );
};

export default InputReadOnly;