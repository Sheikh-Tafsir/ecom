import {useMutation} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {AuthenticatedAxios} from "@/services/http/Axios";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

/**
 * Provides password change mutation for the current authenticated user.
 */
export const useChangePassword = ({setError, onSuccessReset} = {}) => {
    const navigate = useNavigate();

    return useMutation({
        mutationFn: (data) =>
            AuthenticatedAxios.put("/profile/password", {
                currentPassword: data.currentPassword,
                newPassword: data.newPassword,
                confirmNewPassword: data.confirmNewPassword,
            }),
        onSuccess: () => {
            toastify(TOAST_TYPE.SUCCESS, "Password changed successfully");
            onSuccessReset?.();
            navigate("/profile", {replace: true});
        },
        onError: (error) => {
            if (setError) {
                handleErrors(error, setError);
            }
        },
    });
};
