import {getError} from "@/utils/ErrorUtils";

const InputError = ({errors, field}) => {
    const message = getError(errors, field);
    if (!message) return null;

    return (
        <p role="alert" className="text-xs font-medium text-red-600 whitespace-pre-line">
            {message}
        </p>
    );
};

export default InputError;