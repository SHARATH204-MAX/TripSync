package com.tripsync.invitation.dto;

import com.tripsync.invitation.entity.InvitationStatus;
import com.tripsync.trip.entity.TripMemberRole;

import java.time.LocalDateTime;

public record InvitationResponse(
        Long invitationId,
        Long tripId,
        String inviteeEmail,
        TripMemberRole proposedRole,
        InvitationStatus status,
        LocalDateTime expiresAt,
        /**
         * Shareable accept link. Only populated when the invitation is created —
         * lets the owner send the invite manually when the e-mail provider is
         * unavailable. Null on accept/reject responses.
         */
        String inviteLink,

        /**
         * Whether the invitation e-mail was accepted by the e-mail provider.
         * Null on accept/reject responses (no e-mail is involved there).
         * Never blocks creation: the invitation exists either way, so a false
         * here simply means "share inviteLink yourself".
         */
        Boolean emailSent

) {
}
