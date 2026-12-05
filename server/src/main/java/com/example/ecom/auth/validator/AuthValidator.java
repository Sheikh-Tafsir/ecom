package com.example.ecom.auth.validator;

import com.example.ecom.auth.dto.SignupRequest;
import com.example.ecom.auth.dto.VerifyForgetPasswordOtpRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.validation.Errors;

@Component
public class AuthValidator {

    public void validateSignup(SignupRequest signupRequest, Errors errors) {
        validatePasswords(signupRequest.password(), signupRequest.confirmPassword(), "confirmPassword", errors);
    }

    public void validateForgetPassword(VerifyForgetPasswordOtpRequest request, Errors errors) {
        validatePasswords(request.password(), request.confirmPassword(), "confirmPassword", errors);
    }

    public void validatePasswords(String password, String confirmPassword, Errors errors) {
        validatePasswords(password, confirmPassword, "newPassword", errors);
    }

    public void validatePasswords(String password, String confirmPassword, String fieldName, Errors errors) {
        if (StringUtils.hasText(password) && StringUtils.hasText(confirmPassword) && !confirmPassword.equals(password)) {
            errors.rejectValue(fieldName, "error.password.confirm.password.not.match");
        }
    }
}
