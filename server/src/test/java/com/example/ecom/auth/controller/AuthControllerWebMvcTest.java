package com.example.ecom.auth.controller;

import com.example.ecom.auth.dto.LoginRequest;
import com.example.ecom.auth.dto.TokenDto;
import com.example.ecom.auth.service.AuthService;
import com.example.ecom.auth.service.AuthTokenService;
import com.example.ecom.auth.service.OAuthService;
import com.example.ecom.auth.validator.AuthValidator;
import com.example.ecom.common.config.SecurityConfig;
import com.example.ecom.common.enums.UserStatus;
import com.example.ecom.common.exception.GlobalExceptionHandler;
import com.example.ecom.common.exception.InvalidRefreshTokenException;
import com.example.ecom.common.service.JwtService;
import com.example.ecom.test.MockMvcSecurityTestConfig;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Objects;
import java.util.UUID;

import static com.example.ecom.common.utils.CacheConstants.CACHE_REVOKED_ACCESS_TOKENS;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = AuthController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class, JwtService.class, MockMvcSecurityTestConfig.class})
class AuthControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private CacheManager cacheManager;

    @MockitoBean
    private AuthValidator authValidator;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private AuthTokenService authTokenService;

    @MockitoBean
    private OAuthService oAuthService;

    @MockitoBean
    private UserDetailsService userDetailsService;

    @BeforeEach
    void clearRevocationCache() {
        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS)).clear();
    }

    @Test
    void login_withInvalidPayload_returns422ValidationErrors() throws Exception {
        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"not-an-email\",\"password\":\"123\"}"))
                .andExpect(status().is(422))
                .andExpect(jsonPath("$.errors.email").exists())
                .andExpect(jsonPath("$.errors.password").exists());
    }

    @Test
    void login_withBadCredentials_returns401() throws Exception {
        when(authService.login(any(LoginRequest.class)))
                .thenThrow(new BadCredentialsException("Invalid credentials"));

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"user@example.com\",\"password\":\"WrongPass1\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Invalid credentials"));
    }

    @Test
    void login_withValidCredentials_returnsApiResponseAndHttpOnlyCookie() throws Exception {
        TokenDto dto = new TokenDto("access-jwt-token", "refresh-jwt-token");
        when(authService.login(any(LoginRequest.class))).thenReturn(dto);
        doAnswer(invocation -> {
            HttpServletResponse res = invocation.getArgument(0);
            res.addHeader("Set-Cookie", "refreshToken=refresh-jwt-token; HttpOnly; Path=/");
            return null;
        }).when(authTokenService).addRefreshCookie(any(), any());

        mockMvc.perform(post("/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"user@example.com\",\"password\":\"ValidPass1\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.containsString("HttpOnly")))
                .andExpect(jsonPath("$.data").value("access-jwt-token"))
                .andExpect(jsonPath("$.message").value("Login successful!"));
    }

    @Test
    void logout_allowsRevokedAccessTokenToClearRefreshCookie() throws Exception {
        UUID userId = UUID.randomUUID();
        String token = MockMvcSecurityTestConfig.mintAccessToken(jwtService, userId, UserStatus.ACTIVE);
        String jti = jwtService.parseAccessTokenClaims(token).getId();
        Objects.requireNonNull(cacheManager.getCache(CACHE_REVOKED_ACCESS_TOKENS)).put(jti, Boolean.TRUE);

        mockMvc.perform(post("/auth/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Logout Successful"));

        verify(authTokenService).logout(any(), any());
    }

    @Test
    void refreshAccessToken_withInvalidRefreshToken_returns401() throws Exception {
        when(authTokenService.refreshAccessToken(any()))
                .thenThrow(new InvalidRefreshTokenException("Invalid refresh token"));

        mockMvc.perform(post("/auth/access-token/refresh"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errors.global[0]").value("Refresh Token is invalid or expired"));
    }
}
