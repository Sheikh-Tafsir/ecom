import {Label} from '@/components/ui/label';
import {cn} from '@/lib/utils';

const StaredLabel = ({label, field = null, className}) => {
    return (
        <Label htmlFor={field ?? label.toLowerCase()} className={cn("flex items-center text-xs font-medium text-slate-700 mb-1.5", className)}>
            {label}
            <span className="text-red-600 ml-0.5">*</span>
        </Label>
    );
};

export default StaredLabel;