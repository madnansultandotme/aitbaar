package digital.zeppelinlabs.aitbaar.domain

import java.net.URLEncoder

object AitbaarConfig {
    const val BASE_URL = "https://aitbaar.zebuilderspakistan.tech"

    // Public web pages
    fun attendanceUrl(token: String): String =
        "$BASE_URL/attendance/${URLEncoder.encode(token.trim(), "UTF-8")}"

    fun verifyUrl(certificateId: String): String =
        "$BASE_URL/verify/${URLEncoder.encode(certificateId.trim(), "UTF-8")}"

    fun organizerUrl(slug: String): String =
        "$BASE_URL/o/${URLEncoder.encode(slug.trim(), "UTF-8")}"

    fun eventUrl(organizerSlug: String, eventSlug: String): String =
        "$BASE_URL/o/${URLEncoder.encode(organizerSlug.trim(), "UTF-8")}/${URLEncoder.encode(eventSlug.trim(), "UTF-8")}"

    fun certificatesUrl(): String = "$BASE_URL/certificates"

    fun organizerHomeUrl(): String = "$BASE_URL/organizer"
    fun organizerProfileUrl(): String = "$BASE_URL/organizer/profile"
    fun organizerSecurityUrl(): String = "$BASE_URL/organizer/security"
    fun organizerTemplatesUrl(): String = "$BASE_URL/organizer/templates"
    fun organizerEventUrl(eventId: String): String =
        "$BASE_URL/organizer/events/${URLEncoder.encode(eventId, "UTF-8")}"
    fun organizerEventParticipantsUrl(eventId: String): String =
        "${organizerEventUrl(eventId)}/participants"
    fun organizerEventAttendanceUrl(eventId: String): String =
        "${organizerEventUrl(eventId)}/attendance"
    fun organizerEventCertificatesUrl(eventId: String): String =
        "${organizerEventUrl(eventId)}/certificates"

    // Better Auth & REST API endpoints
    fun authSignInUrl(): String = "$BASE_URL/api/auth/sign-in/email"
    fun authSignUpUrl(): String = "$BASE_URL/api/auth/sign-up/email"
    fun authSignOutUrl(): String = "$BASE_URL/api/auth/sign-out"
    fun authSessionUrl(): String = "$BASE_URL/api/auth/get-session"
    fun authTwoFactorVerifyUrl(backupCode: Boolean): String =
        "$BASE_URL/api/auth/two-factor/${if (backupCode) "verify-backup-code" else "verify-totp"}"
    fun eventsApiUrl(): String = "$BASE_URL/api/events"
    fun eventDetailApiUrl(eventId: String): String = "$BASE_URL/api/events/${URLEncoder.encode(eventId, "UTF-8")}"
    fun eventAttendanceApiUrl(eventId: String, open: Boolean): String =
        "$BASE_URL/api/events/${URLEncoder.encode(eventId, "UTF-8")}/attendance/${if (open) "open" else "close"}"
    fun verifyApiUrl(certificateId: String): String =
        "$BASE_URL/api/verify/${URLEncoder.encode(certificateId.trim(), "UTF-8")}"
    fun attendanceApiUrl(token: String): String =
        "$BASE_URL/api/attendance/${URLEncoder.encode(token.trim(), "UTF-8")}"
    fun revokeCertificateApiUrl(certificateId: String): String =
        "$BASE_URL/api/certificates/${URLEncoder.encode(certificateId.trim(), "UTF-8")}/revoke"
    fun eventSyncRosterUrl(eventId: String): String =
        "$BASE_URL/api/events/${URLEncoder.encode(eventId, "UTF-8")}/sync/roster"
    fun eventAttendanceBatchUrl(eventId: String): String =
        "$BASE_URL/api/events/${URLEncoder.encode(eventId, "UTF-8")}/attendance/batch"
}
