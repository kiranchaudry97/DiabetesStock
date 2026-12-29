
package be.ehb.diabetesstock.services;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger logger =
            LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.from}")
    private String fromEmail;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    // ==========================================
    // PATIËNT UITNODIGEN
    // ==========================================

    public void verstuurUitnodiging(
            String ontvanger,
            String naam,
            String uitnodigingslink) {

        try {

            logger.info(
                    "Uitnodigingsmail wordt voorbereid voor: {}",
                    ontvanger
            );

            // E-mailbericht aanmaken
            MimeMessage message = mailSender.createMimeMessage();

            MimeMessageHelper helper =
                    new MimeMessageHelper(
                            message,
                            false,
                            "UTF-8"
                    );

            // Afzender en ontvanger
            helper.setFrom(fromEmail);
            helper.setTo(ontvanger);

            // Onderwerp
            helper.setSubject(
                    "Uitnodiging voor DiabetesStock"
            );

            // HTML-inhoud
            String inhoud = """
                    <!DOCTYPE html>
                    <html lang="nl">
                    <head>
                        <meta charset="UTF-8">
                        <meta name="viewport"
                              content="width=device-width, initial-scale=1.0">
                        <title>Uitnodiging DiabetesStock</title>
                    </head>

                    <body style="
                        margin: 0;
                        padding: 30px 15px;
                        background-color: #f3f6fb;
                        font-family: Arial, sans-serif;
                    ">

                        <div style="
                            max-width: 560px;
                            margin: auto;
                            padding: 35px;
                            background-color: #ffffff;
                            border-radius: 12px;
                        ">

                            <h1 style="
                                color: #203d68;
                                font-size: 25px;
                                margin-bottom: 20px;
                            ">
                                Welkom bij DiabetesStock!
                            </h1>

                            <p style="color: #334155;">
                                Beste %s,
                            </p>

                            <p style="
                                color: #475569;
                                line-height: 1.7;
                            ">
                                Je bent uitgenodigd om DiabetesStock
                                te gebruiken.
                            </p>

                            <p style="
                                color: #475569;
                                line-height: 1.7;
                            ">
                                Activeer je account via de onderstaande
                                knop. Je kunt daarna zelf een veilig
                                wachtwoord instellen.
                            </p>

                            <div style="
                                margin: 30px 0;
                                text-align: center;
                            ">

                                <a href="%s"
                                   style="
                                       display: inline-block;
                                       padding: 14px 28px;
                                       background-color: #203d68;
                                       color: #ffffff;
                                       text-decoration: none;
                                       border-radius: 8px;
                                       font-weight: bold;
                                   ">
                                    Account activeren
                                </a>

                            </div>

                            <p style="
                                color: #64748b;
                                font-size: 13px;
                                line-height: 1.6;
                            ">
                                Deze uitnodigingslink is 48 uur geldig.
                            </p>

                            <p style="
                                color: #64748b;
                                font-size: 13px;
                                line-height: 1.6;
                            ">
                                Werkt de knop niet? Kopieer dan deze link
                                naar je browser:
                            </p>

                            <p style="
                                word-break: break-all;
                                font-size: 12px;
                            ">
                                <a href="%s" style="color: #2563eb;">
                                    %s
                                </a>
                            </p>

                            <hr style="
                                border: none;
                                border-top: 1px solid #e2e8f0;
                                margin: 30px 0;
                            ">

                            <p style="
                                color: #64748b;
                                font-size: 13px;
                            ">
                                Met vriendelijke groeten,<br>
                                <strong>DiabetesStock</strong>
                            </p>

                        </div>

                    </body>
                    </html>
                    """.formatted(
                    escapeHtml(naam),
                    escapeHtml(uitnodigingslink),
                    escapeHtml(uitnodigingslink),
                    escapeHtml(uitnodigingslink)
            );

            // HTML-inhoud instellen
            helper.setText(inhoud, true);

            // E-mail verzenden
            mailSender.send(message);

            logger.info(
                    "Uitnodigingsmail succesvol aan SMTP-server aangeboden voor: {}",
                    ontvanger
            );

        } catch (MessagingException | MailException e) {

            logger.error(
                    "Uitnodigingsmail kon niet worden verstuurd naar: {}",
                    ontvanger,
                    e
            );

            throw new RuntimeException(
                    "Uitnodigingsmail kon niet worden verstuurd: "
                            + e.getMessage(),
                    e
            );
        }
    }

    // ==========================================
    // HTML-TEKST VEILIG MAKEN
    // ==========================================

    private String escapeHtml(String tekst) {

        if (tekst == null) {
            return "";
        }

        return tekst
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
