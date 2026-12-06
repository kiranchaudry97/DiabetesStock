
package be.ehb.diabetesstock.controller;

import be.ehb.diabetesstock.dto.UserResponse;
import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.services.UserService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Optional;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // Gebruiker ophalen via ID
    @GetMapping("/{id}")
    public UserResponse getUserById(@PathVariable Integer id) {

        Optional<User> userOptional = userService.findById(id);

        User user = userOptional.orElseThrow(
                () -> new RuntimeException("Gebruiker niet gevonden")
        );

        return new UserResponse(
                user.getId(),
                user.getNaam(),
                user.getEmail(),
                user.getRol()
        );
    }
}

