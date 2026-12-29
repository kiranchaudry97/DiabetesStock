
package be.ehb.diabetesstock.security;

import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpMethod;

import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

    // ==========================================
    // PASSWORD ENCODER
    // ==========================================

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }


    // ==========================================
    // CORS CONFIGURATIE
    // ==========================================

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        // Toegestane frontend-origin.
        configuration.setAllowedOrigins(List.of(
                "http://localhost:63342"
        ));

        // Toegestane HTTP-methodes.
        configuration.setAllowedMethods(List.of(
                "GET",
                "POST",
                "PUT",
                "DELETE",
                "OPTIONS"
        ));

        // Toegestane headers.
        configuration.setAllowedHeaders(List.of(
                "Authorization",
                "Content-Type",
                "Accept"
        ));

        // Geen cookies of sessiecredentials via CORS.
        configuration.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }


    // ==========================================
    // SECURITY CONFIGURATIE
    // ==========================================

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http

                // CORS inschakelen.
                .cors(Customizer.withDefaults())

                // CSRF uitschakelen voor deze API-configuratie.
                .csrf(csrf -> csrf.disable())

                // ==================================
                // TOEGANGSREGELS
                // ==================================

                .authorizeHttpRequests(auth -> auth

                        // Publiek toegankelijk:
                        // Patiëntgegevens van uitnodiging ophalen.
                        .requestMatchers(
                                HttpMethod.GET,
                                "/api/users/invitation"
                        ).permitAll()

                        // Publiek toegankelijk:
                        // Patiëntaccount activeren.
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/users/activate-account"
                        ).permitAll()

                        // Alle andere endpoints vereisen login.
                        .anyRequest().authenticated()
                )

                // HTTP Basic authenticatie.
                .httpBasic(Customizer.withDefaults());

        return http.build();
    }
}
