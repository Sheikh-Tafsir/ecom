import {Link, useNavigate} from 'react-router-dom';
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
import InputError from '@/components/common/InputError';


const ForgetPasswordSchema = z.object({
    email: z
        .string()
        .min(1, 'Email is required')
        .max(31, 'Email must be shorter than 31 characters')
        .email('Please enter a valid email address'),
});

const ForgetPassword = () => {
    const navigate = useNavigate();

    const {register, handleSubmit, setError, reset, formState: {errors, isSubmitting}} = useForm({
        resolver: zodResolver(ForgetPasswordSchema)
    });

    const handleForgetPassword = async (data) => {
        try {
            await PublicAxios.post(`/auth/forget-password`, data)

            const email = data.email;
            reset();

            navigate(`/auth/forget-password/verify?email=${email}`);
        } catch (error) {
            handleErrors(error, setError);
        }
    }

    return (
        <div className='lg:flex min-h-screen pt-16 lg:pt-0'>
            <div className='flex w-full lg:w-[50%] bg-slate-50 min-h-[calc(100vh-4rem)] lg:min-h-screen items-center justify-center p-4 sm:p-6'>
                <Card className="w-full max-w-[420px]">
                    <form onSubmit={handleSubmit(handleForgetPassword)}>
                        <CardHeader>
                            <CardTitle>Forgot Password</CardTitle>
                            <CardDescription>
                                Good to see you again
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            <InputError errors={errors} field={GLOBAL_ERROR}/>

                            <FormField label="Email" field="email" errors={errors} required className="space-y-1">
                                <Input type="email" placeholder="ex something12@gmail.com" {...register('email')} required/>
                            </FormField>
                        </CardContent>

                        <CardFooter className="flex-col gap-2 ">
                            {isSubmitting ? 
                                <ButtonLoading/>
                                : 
                                <Button type="submit" className="w-full">Reset Password</Button>
                            }

                            <Link to="/auth/login" className='text-sm'>Remember Password?</Link>
                        </CardFooter>
                    </form>
                </Card>
            </div>

            <div className='hidden lg:block lg:w-[50%]'>
                <img src='https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSni4W_ssx3U1KqS7a7wY_Q4NVU2hW3CP-1jA&s'
                     className='object-cover h-full w-full' alt={""}/>
            </div>
        </div>
    )
}

export default ForgetPassword
