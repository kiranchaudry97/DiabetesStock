
package be.ehb.diabetesstock;

import be.ehb.diabetesstock.services.UserService;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class DiabetesStockApplication {

    public static void main(String[] args) {
        SpringApplication.run(DiabetesStockApplication.class, args);
    }

    @Bean
    CommandLineRunner resetPatientWachtwoord(UserService userService) {
        return args -> {

            // Vul hier lokaal je nieuwe wachtwoord in.
            String nieuwWachtwoord = "Test123!";

            userService.wijzigWachtwoord(1, nieuwWachtwoord);

            System.out.println();
            System.out.println("========== WACHTWOORD RESET ==========");
            System.out.println("Patiënt ID: 1");
            System.out.println("Nieuw wachtwoord opgeslagen: true");
            System.out.println("======================================");
            System.out.println();
        };
    }
}
