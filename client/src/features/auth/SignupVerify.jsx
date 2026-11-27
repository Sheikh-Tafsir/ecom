import {useState} from 'react';
import {useNavigate, useLocation} from 'react-router-dom';
import { useForm } from 'react-hook-form';
import z from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

import {Button} from "@/components/ui/button"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card"
import {Input} from "@/components/ui/input"
import {PublicAxios} from '@/services/http/Axios.js';
import {ButtonLoading} from '@/components/common/ButtonLoading';
import { GLOBAL_ERROR, handleErrors } from '@/utils/ErrorUtils';
import FormField from '@/components/common/FormField';
import { useUserStore } from '@/store/useUserStore';
import InputError from '@/components/common/InputError';

const SignupVerifySchema = z.object({
    otp: z.string().min(1, 'OTP is required'),
});

const SignupVerify = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const email = new URLSearchParams(location.search).get("email");

    const {register, handleSubmit, setError, reset, formState: {errors, isSubmitting}} = useForm({
        resolver: zodResolver(SignupVerifySchema)
    });

    const {login} = useUserStore();
    
    const [isResendOtpButtonLoading, setIsResendOtpButtonLoading] = useState(false);

    const handleSignupVerify = async (data) => {
        try {
            const response = await PublicAxios.post('/auth/signup/verify', {
                ...data,
                email
            });

            reset();
            login(response.data.data);

            navigate("/", {replace: true});
        } catch (error) {
            handleErrors(error, setError);
        }
    }

    const handleResendOTP = async () => {
        setIsResendOtpButtonLoading(true);

        try {
            await PublicAxios.post('/auth/signup/resend',
                {
                    email,
                }
            )
        } catch (error) {
            handleErrors(error, setError);
        } finally {
            setIsResendOtpButtonLoading(false);
        }
    }

    return (
        <div className='lg:flex min-h-screen pt-16 lg:pt-0'>
            <div className='flex w-full lg:w-[50%] bg-slate-50 min-h-[calc(100vh-4rem)] lg:min-h-screen items-center justify-center p-4 sm:p-6'>
                <Card className="w-full max-w-[420px]">
                    <form onSubmit={handleSubmit(handleSignupVerify)}>
                        <CardHeader>
                            <CardTitle>Verify Email</CardTitle>
                            <CardDescription>
                                Enter otp to complete your registration
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>
                         
                            <FormField label="otp" field="otp" errors={errors} required className="space-y-1">
                                <Input type="text" {...register("otp")} required/>
                            </FormField>
                        </CardContent>

                        <CardFooter className="flex-col gap-2 ">
                            {isSubmitting ?
                                <ButtonLoading/>
                                :
                                <Button type="submit" className="w-full">Submit</Button>
                            }

                            {isResendOtpButtonLoading ? 
                                <ButtonLoading/>
                                : 
                                <Button variant="outline" className="w-full" onClick={handleResendOTP}>
                                    Resend OTP?
                                </Button>
                            }
                        </CardFooter>
                    </form>
                </Card>
            </div>

            <div className='hidden lg:block lg:w-[50%]'>
                <img src='https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSni4W_ssx3U1KqS7a7wY_Q4NVU2hW3CP-1jA&s'
                     className='object-cover h-full w-full' alt="signup verification visual"/>
            </div>
        </div>
    )
}

export default SignupVerify
