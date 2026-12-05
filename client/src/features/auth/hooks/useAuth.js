import {useMutation} from "@tanstack/react-query";
import {useNavigate} from "react-router-dom";

import {PublicAxios} from "@/services/http/Axios";
import {useUserStore} from "@/store/useUserStore";
import {TOAST_TYPE} from "@/constants/app.constants";
import {toastify} from "@/common/toastify.js";
import {handleErrors} from "@/utils/ErrorUtils";

/**
 * Auth mutations for login, Google OAuth, signup, OTP verification/resend, and password reset.
 */
export const useAuthMutations = ({setError, onReset, redirectTo = "/"} = {}) => {
    const navigate = useNavigate();
    const {login} = useUserStore();

    const loginMutation = useMutation({
        mutationFn: async (data) => {
            const response = await PublicAxios.post("/auth/login", data);
            return response.data.data;
        },
        onSuccess: (token) => {
            login(token);
            navigate(redirectTo, {replace: true});
        },
        onError: (error) => handleErrors(error, setError),
    });

    const googleLoginMutation = useMutation({
        mutationFn: async (accessToken) => {
            const response = await PublicAxios.post("/auth/google-login", {
                token: accessToken,
            });
            return response.data.data;
        },
        onSuccess: (token) => {
            login(token);
            onReset?.();
            navigate(redirectTo, {replace: true});
        },
        onError: (error) => handleErrors(error, setError),
    });

    const signupMutation = useMutation({
        mutationFn: async (data) => {
            await PublicAxios.post("/auth/signup", data);
            return data.email;
        },
        onSuccess: (email) => {
            toastify(TOAST_TYPE.SUCCESS, "Verification code sent to your email");
            onReset?.();
            navigate(`/auth/signup/verify?email=${encodeURIComponent(email)}`);
        },
        onError: (error) => handleErrors(error, setError),
    });

    const verifySignupMutation = useMutation({
        mutationFn: async ({otp, email}) => {
            const response = await PublicAxios.post("/auth/signup/verify", {
                otp,
                email,
            });
            return response.data.data;
        },
        onSuccess: (token) => {
            toastify(TOAST_TYPE.SUCCESS, "Email verified! Welcome aboard.");
            onReset?.();
            login(token);
            navigate("/", {replace: true});
        },
        onError: (error) => handleErrors(error, setError),
    });

    const resendSignupOtpMutation = useMutation({
        mutationFn: async (email) => {
            await PublicAxios.post("/auth/signup/resend", {email});
        },
        onSuccess: () => {
            toastify(TOAST_TYPE.SUCCESS, "A new verification code has been sent");
        },
        onError: (error) => handleErrors(error, setError),
    });

    const forgetPasswordMutation = useMutation({
        mutationFn: async (data) => {
            await PublicAxios.post("/auth/forget-password", data);
            return data.email;
        },
        onSuccess: (email) => {
            toastify(TOAST_TYPE.SUCCESS, "Reset code sent to your email");
            onReset?.();
            navigate(`/auth/forget-password/verify?email=${encodeURIComponent(email)}`);
        },
        onError: (error) => handleErrors(error, setError),
    });

    const verifyForgetPasswordMutation = useMutation({
        mutationFn: async ({otp, password, confirmPassword, email}) => {
            await PublicAxios.post("/auth/forget-password/verify", {
                otp,
                password,
                confirmPassword,
                email,
            });
        },
        onSuccess: () => {
            toastify(TOAST_TYPE.SUCCESS, "Password reset successful. Please sign in.");
            onReset?.();
            navigate("/auth/login", {replace: true});
        },
        onError: (error) => handleErrors(error, setError),
    });

    const resendForgetOtpMutation = useMutation({
        mutationFn: async (email) => {
            await PublicAxios.post("/auth/forget-password/resend", {email});
        },
        onSuccess: () => {
            toastify(TOAST_TYPE.SUCCESS, "A new reset code has been sent");
        },
        onError: (error) => handleErrors(error, setError),
    });

    return {
        loginMutation,
        googleLoginMutation,
        signupMutation,
        verifySignupMutation,
        resendSignupOtpMutation,
        forgetPasswordMutation,
        verifyForgetPasswordMutation,
        resendForgetOtpMutation,
    };
};
