
package be.ehb.diabetesstock.security;

import be.ehb.diabetesstock.entity.User;
import be.ehb.diabetesstock.repository.UserRepository;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CustomUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String email)
            throws UsernameNotFoundException {

        String genormaliseerdEmail = email.trim().toLowerCase();

        User user = userRepository.findByEmail(genormaliseerdEmail)
                .orElseThrow(() ->
                        new UsernameNotFoundException(
                                "Gebruiker niet gevonden."
                        )
                );

        return org.springframework.security.core.userdetails.User
                .withUsername(user.getEmail())
                .password(user.getWachtwoordHash())
                .roles(user.getRol())
                .disabled(!user.isActief())
                .build();
    }
}
