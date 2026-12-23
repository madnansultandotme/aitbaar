package digital.zeppelinlabs.aitbaar.data.model

enum class Role { ADMIN, HOST }

enum class EventStatus {
    DRAFT,
    PUBLISHED,
    ONGOING,
    ATTENDANCE_OPEN,
    ATTENDANCE_CLOSED,
    COMPLETED;

    val label: String
        get() = when (this) {
            DRAFT -> "Draft"
            PUBLISHED -> "Published"
            ONGOING -> "Ongoing"
            ATTENDANCE_OPEN -> "Attendance open"
            ATTENDANCE_CLOSED -> "Attendance closed"
            COMPLETED -> "Completed"
        }
}

enum class AttendanceState { OPEN, CLOSED }

enum class CheckInMode {
    EVENT_LINK,
    DAY_LINKS;

    val label: String
        get() = when (this) {
            EVENT_LINK -> "One check-in link"
            DAY_LINKS -> "Link per day"
        }
}

enum class CertificateType {
    PARTICIPATION,
    COMPLETION,
    VOLUNTEER,
    SPEAKER,
    MENTOR,
    ORGANIZER,
    WINNER;

    val label: String
        get() = when (this) {
            PARTICIPATION -> "Participation"
            COMPLETION -> "Completion"
            VOLUNTEER -> "Volunteer"
            SPEAKER -> "Speaker"
            MENTOR -> "Mentor"
            ORGANIZER -> "Organizer"
            WINNER -> "Winner"
        }
}

enum class CertificateStatus { GENERATED, REVOKED }

enum class AuditAction {
    EVENT_CREATED,
    EVENT_UPDATED,
    CSV_IMPORTED,
    ATTENDANCE_OPENED,
    ATTENDANCE_CLOSED,
    ATTENDANCE_MANUALLY_UPDATED,
    TEMPLATE_CREATED,
    TEMPLATE_UPDATED,
    CERTIFICATE_GENERATED,
    CERTIFICATE_REVOKED,
    ORGANIZER_PROFILE_UPDATED,
    ORGANIZER_SUSPENDED,
    ORGANIZER_REACTIVATED,
    REGISTRATION_SUBMITTED,
    REGISTRATION_STATUS_CHANGED,
    REGISTRATION_CANCELLED,
    REGISTRATION_SETTINGS_UPDATED,
    TICKET_TYPE_UPDATED;

    val displayName: String
        get() = name.lowercase().replace('_', ' ')
}

enum class RegistrationStatus {
    GOING,
    PENDING,
    WAITLIST,
    NOT_GOING;

    val label: String
        get() = when (this) {
            GOING -> "Going"
            PENDING -> "Pending"
            WAITLIST -> "Waitlist"
            NOT_GOING -> "Not going"
        }
}

enum class NotGoingReason {
    DECLINED,
    CANCELLED;

    val label: String
        get() = when (this) {
            DECLINED -> "Declined"
            CANCELLED -> "Cancelled"
        }
}

enum class RegistrationSource { IMPORT, FORM }

enum class QuestionType {
    SHORT_TEXT,
    LONG_TEXT,
    SINGLE_CHOICE,
    MULTI_CHOICE,
    CHECKBOX,
    TERMS,
    WEBSITE,
    SOCIAL,
    NUMBER,
    DATE;

    val label: String
        get() = when (this) {
            SHORT_TEXT -> "Short text"
            LONG_TEXT -> "Long text"
            SINGLE_CHOICE -> "Single choice"
            MULTI_CHOICE -> "Multiple choice"
            CHECKBOX -> "Checkbox"
            TERMS -> "Terms"
            WEBSITE -> "Website"
            SOCIAL -> "Social"
            NUMBER -> "Number"
            DATE -> "Date"
        }
}

enum class PublicEventPhase {
    CHECKIN_OPEN,
    TODAY,
    UPCOMING,
    COMPLETED,
    PAST;

    val label: String
        get() = when (this) {
            CHECKIN_OPEN -> "Check-in open"
            TODAY -> "Today"
            UPCOMING -> "Upcoming"
            COMPLETED -> "Completed"
            PAST -> "Past"
        }
}

enum class RegistrationFormState { OPEN, WAITLIST, FULL, CLOSED }

enum class ClosedReason {
    DISABLED,
    NOT_PUBLIC,
    EVENT_COMPLETED,
    EVENT_ENDED,
    NOT_YET_ON_SALE,
    SALES_ENDED
}

enum class TicketAvailability { HIDDEN, NOT_YET, ENDED, SOLD_OUT, ON_SALE }

enum class GuestTab(val label: String) {
    GOING("Going"),
    PENDING("Pending"),
    WAITLIST("Waitlist"),
    NOT_GOING("Not going"),
    CHECKED_IN("Checked in"),
    NOT_CHECKED_IN("Not checked in"),
    ALL("All")
}
