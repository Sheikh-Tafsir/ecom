package com.example.ecom.common.exception;

import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.NoResultException;
import jakarta.validation.ValidationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import static com.example.ecom.common.utils.ResponseUtils.error;
import static com.example.ecom.common.utils.ResponseUtils.handlerMethodValidationExceptionError;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final String ACCESS_TOKEN_INVALID = "Access Token is invalid or expired";

    private static final String REFRESH_TOKEN_INVALID = "Refresh Token is invalid or expired";

    private static final String PERMISSION_DENIED = "Permission Denied";

    private static final String NOT_FOUND = "No result found";

    private static final String SOMETHING_WENT_WRONG = "Something went wrong";

    private static final String OPTIMISTIC_LOCKING_FAILURE = "The record was updated by another session. Please try again.";

    // 400
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<?> handleHandlerMethodValidationException(HandlerMethodValidationException ex) {
        log.error("request params values are invalid: {}", ex.getMessage());
        return handlerMethodValidationExceptionError(ex);
    }

    // 400
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleIllegalArgumentException(IllegalArgumentException ex) {
        log.error("Input values are invalid: {}", ex.getMessage());
        return error("Invalid input value", HttpStatusCode.valueOf(400));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<?> handleMethodArgumentTypeMismatchException(MethodArgumentTypeMismatchException ex) {
        log.error("Parameter type mismatch for '{}': {}", ex.getName(), ex.getMessage());
        return error("Invalid parameter value", HttpStatusCode.valueOf(400));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> handleHttpMessageNotReadableException(HttpMessageNotReadableException ex) {
        log.warn("Malformed request body: {}", ex.getMessage());
        return error("Invalid request body", HttpStatusCode.valueOf(400));
    }

    @ExceptionHandler({
            MissingServletRequestParameterException.class,
            MissingRequestHeaderException.class,
            MissingServletRequestPartException.class
    })
    public ResponseEntity<?> handleMissingRequestParameterException(Exception ex) {
        log.warn("Missing request part/parameter: {}", ex.getMessage());
        return error("Missing required request parameter", HttpStatusCode.valueOf(400));
    }

    @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
    public ResponseEntity<?> handleResourceNotFound(Exception ex) {
        log.debug("Endpoint or static resource not found: {}", ex.getMessage());
        return error(NOT_FOUND, HttpStatusCode.valueOf(404));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<?> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        log.warn("Method not allowed: {}", ex.getMessage());
        return error("HTTP method not allowed", HttpStatusCode.valueOf(405));
    }

    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ResponseEntity<?> handleMediaTypeNotAcceptable(HttpMediaTypeNotAcceptableException ex) {
        log.warn("Media type not acceptable: {}", ex.getMessage());
        return error("Media type not acceptable", HttpStatusCode.valueOf(406));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<?> handleMaxUploadSizeExceeded(MaxUploadSizeExceededException ex) {
        log.warn("Uploaded payload too large: {}", ex.getMessage());
        return error("Uploaded file exceeds maximum allowed size", HttpStatusCode.valueOf(413));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<?> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
        log.warn("Unsupported media type: {}", ex.getMessage());
        return error("Unsupported media type", HttpStatusCode.valueOf(415));
    }

    // 401
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<?> handleIllegalArgumentException(BadCredentialsException ex) {
        log.error("Authentication credentials invalid: {}", ex.getMessage());
        return error("Invalid credentials", HttpStatusCode.valueOf(401));
    }

    @ExceptionHandler(AccountStatusException.class)
    public ResponseEntity<?> handleAccountStatusException(AccountStatusException ex) {
        log.error("Account status prevents authentication: {}", ex.getMessage());
        return error("Account is not active", HttpStatusCode.valueOf(401));
    }

    @ExceptionHandler(InvalidAccessTokenException.class)
    public ResponseEntity<?> handleAccessTokenInvalidExceptions(InvalidAccessTokenException ex) {
        log.error("Access token invalid: {}", ex.getMessage());
        return error(ACCESS_TOKEN_INVALID, HttpStatusCode.valueOf(401));
    }

    @ExceptionHandler(InvalidRefreshTokenException.class)
    public ResponseEntity<?> handleRefreshTokenInvalidException(InvalidRefreshTokenException ex) {
        log.error("Refresh token invalid: {}", ex.getMessage());
        return error(REFRESH_TOKEN_INVALID, HttpStatusCode.valueOf(401));
    }

    // 403
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<?> handleAccessDeniedException(AccessDeniedException ex) {
        log.error("Access Denied: {}", ex.getMessage());
        return error(PERMISSION_DENIED,HttpStatusCode.valueOf(403));
    }

    // 404
    @ExceptionHandler(EntityNotFoundException.class)
    public ResponseEntity<?> handleEntityNotFoundException(EntityNotFoundException ex) {
        log.error("Entity not found: {}", ex.getMessage());
        return error("Resource not found", HttpStatusCode.valueOf(404));
    }

    @ExceptionHandler(NoResultException.class)
    public ResponseEntity<?> handleNoResultException(NoResultException ex) {
        log.error("No Result found: {}", ex.getMessage());
        return error(NOT_FOUND, HttpStatusCode.valueOf(404));
    }

    // 409 Conflict
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> handleDataIntegrityViolationException(DataIntegrityViolationException ex) {
        log.error("Data Integrity Violation Exception: {}", ex.getMessage());
        return error("Duplicate request detected. This operation has already been processed.", HttpStatusCode.valueOf(409));
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<?> handleOptimisticLockingFailureException(ObjectOptimisticLockingFailureException ex) {
        log.error("Optimistic locking failure: {}", ex.getMessage());
        return error(OPTIMISTIC_LOCKING_FAILURE, HttpStatusCode.valueOf(409));
    }

    // 422
    @ExceptionHandler(MultipleValidationException.class)
    public ResponseEntity<?> handleMultipleValidationExceptions(MultipleValidationException ex) {
        log.error("Multiple Validation: {}", ex.getBindingResult().toString());
        return error(ex.getBindingResult());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> handleMethodArgumentNotValidException(MethodArgumentNotValidException ex) {
        log.error("Multiple Validation: {}", ex.getBindingResult());
        return error(ex.getBindingResult());
    }

    @ExceptionHandler(ValidationException.class)
    public ResponseEntity<?> handleValidationException(ValidationException ex) {
        log.error("Validation: {}", ex.getMessage());
        return error("Validation failed", HttpStatusCode.valueOf(422));
    }

    // ResponseStatusException (preserves original status code)
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> handleResponseStatusException(ResponseStatusException ex) {
        log.error("ResponseStatusException: {}", ex.getReason());
        return error(SOMETHING_WENT_WRONG, ex.getStatusCode());
    }

    // 500
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<?> handleRuntimeException(RuntimeException ex) {
        log.error("Runtime exception caught [{}]: {}", ex.getClass().getSimpleName(), ex.getMessage(), ex);
        return error(SOMETHING_WENT_WRONG, HttpStatusCode.valueOf(500));
    }

    // Handle all other exceptions
    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleAllExceptions(Exception ex) {
        log.error("Unhandled exception caught {}", ex.getMessage());
        return error(SOMETHING_WENT_WRONG, HttpStatusCode.valueOf(500));
    }
}
