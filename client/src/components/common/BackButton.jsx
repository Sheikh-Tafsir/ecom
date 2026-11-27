import {ArrowLeft} from 'lucide-react'
import {Button} from '../ui/button'
import { useNavigate } from 'react-router-dom';

export const BackButton = ({url, label = "Back"}) => {
    const navigate = useNavigate();

    return (
        <>
            <Button
                variant="ghost"
                onClick={() => navigate(url || -1)}
                className="group pl-0 text-slate-500 hover:text-blue-600 hover:bg-transparent font-bold transition-all"
            >
                <ArrowLeft className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-1"/>
                {label}
            </Button>
        </>
    )
}
