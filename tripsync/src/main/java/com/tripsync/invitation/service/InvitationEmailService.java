package com.tripsync.invitation.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class InvitationEmailService {
    private static final Logger log = LoggerFactory.getLogger(InvitationEmailService.class);

    private final RestClient restClient=RestClient.create();

    @Value("${RESEND_API_KEY}")
    private String resendApiKey;

    @Value("${RESEND_FROM_EMAIL:onboarding@resend.dev}")
    private String fromEmail;

    @Value("${app.invitation.base-url}")
    private String baseUrl;

    public String buildInvitationUrl(Long tripId, String rawToken){
        // tripId is part of the link so the SPA can respond to the invitation
        // without having to guess which trip the token belongs to.
        return baseUrl + "/invitations/accept?tripId=" + tripId
                + "&token=" + rawToken;
    }

    public void sendInvitation(String inviteeEmail, String tripTitle, Long tripId, String rawToken){

        String invitationUrl = buildInvitationUrl(tripId, rawToken);
        String emailBody =
                "You have been invited to join the trip: "
                        + tripTitle + "\n\n"
                        + "Open the following link to review and accept "
                        + "the invitation:\n"
                        + invitationUrl + "\n\n"
                        + "This invitation expires after 48 hours.\n\n"
                        + "If you were not expecting this invitation, "
                        + "you can ignore this email.";

        Map<String,Object> requestBody = Map.of(
                "from",fromEmail,
                "to", List.of(inviteeEmail),
                "subject","TripSync - Trip Invitation",
                "text",emailBody
        );
       ResponseEntity<String> response = restClient.post()
               .uri("https://api.resend.com/emails")
               .contentType(MediaType.APPLICATION_JSON)
               .header("Authorization","Bearer "+resendApiKey)
               .body(requestBody)
               .retrieve()
               .toEntity(String.class);
       // Resend answers 202 with {"id":"..."}; recording it proves the message was
       // accepted for delivery instead of only logging the failures.
       log.info("Resend accepted invitation e-mail for trip {} to {} from {}: {}",
               tripId, inviteeEmail, fromEmail, response.getBody());
    }
}
