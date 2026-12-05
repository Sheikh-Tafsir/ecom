import {ArrowLeft} from 'lucide-react'
import {Button} from '../ui/button'
import {useNavigate} from 'react-router-dom';
import {cn} from '@/lib/utils';

export const BackButton = ({url, label = "Back", className}) => {
    const navigate = useNavigate();

    return (
        <Button
            type="button"
            variant="ghost"
            onClick={() => navigate(url || -1)}
            className={cn(
                "group h-8 px-0 text-sm text-slate-600 hover:text-blue-600 hover:bg-transparent font-medium transition-colors",
                className
            )}
        >
            <ArrowLeft className="w-4 h-4 mr-1.5 transition-transform group-hover:-translate-x-1"/>
            {label}
        </Button>
    )
}
