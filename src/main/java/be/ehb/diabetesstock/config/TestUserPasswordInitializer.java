
package be.ehb.diabetesstock.config;

import be.ehb.diabetesstock.services.UserService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class TestUserPasswordInitializer {
    @Bean
    public CommandLineRunner initializeTestPasswords(
            UserService userService,
            PasswordEncoder passwordEncoder) {

        return args -> {

            // Testaccount patiënt
            userService.findByEmail("patient@test.be")
                    .ifPresent(user -> {
                        if ("TEST_HASH_PATIENT".equals(user.getWachtwoordHash())) {
                            userService.wijzigWachtwoord(
                                    user.getId(),
                                    "PatientTest123!"
                            );
                        }
                    });

            // Eerste testaccount zorgverlener
            userService.findByEmail("zorgverlener@test.be")
                    .ifPresent(user -> {
                        if ("TEST_HASH_CAREGIVER".equals(user.getWachtwoordHash())) {
                            userService.wijzigWachtwoord(
                                    user.getId(),
                                    "CaregiverTest123!"
                            );
                        }
                    });

            // Tweede testaccount zorgverlener
            // Wachtwoord tijdelijk opnieuw instellen
            userService.findByEmail("zorgverlener2@test.be")
                    .ifPresent(user -> {
                        userService.wijzigWachtwoord(
                                user.getId(),
                                "Test123!"
                        );
                    });

            // Controle van de tweede zorgverlener
            userService.findByEmail("zorgverlener2@test.be")
                    .ifPresent(user -> {

                        System.out.println(
                                "Tweede zorgverlener gevonden: "
                                        + user.getEmail()
                        );

                        System.out.println(
                                "Rol: " + user.getRol()
                        );

                        System.out.println(
                                "Hash begint met BCrypt: "
                                        + user.getWachtwoordHash()
                                        .startsWith("$2")
                        );

                        // Controleren of het wachtwoord overeenkomt
                        boolean correct = passwordEncoder.matches(
                                "Test123!",
                                user.getWachtwoordHash()
                        );

                        System.out.println(
                                "BCrypt wachtwoord komt overeen: " + correct
                        );
                    });
        };
    }
}
