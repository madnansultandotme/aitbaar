package digital.zeppelinlabs.aitbaar.domain

import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.Normalizer
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

// ───────────── Enums mirroring prisma/schema.prisma ─────────────

enum class UserRole { ADMIN, HOST }

enum class EventStatus(val label: String) {
    DRAFT("Draft"),
    PUBLISHED("Published"),
    ONGOING("Ongoing"),
    ATTENDANCE_OPEN("Attendance open"),
    ATTENDANCE_CLOSED("Attendance closed"),
    COMPLETED("Completed")
}

enum class AttendanceState { OPEN, CLOSED }
enum class CheckInMode(val label: String) {
    EVENT_LINK("One check-in link"),
    DAY_LINKS("Link per day")
}

enum class CertificateType(val label: String) {
    PARTICIPATION("Participation"),
    COMPLETION("Completion"),
    VOLUNTEER("Volunteer"),
    SPEAKER("Speaker"),
    MENTOR("Mentor"),
    ORGANIZER("Organizer"),
    WINNER("Winner")
}

enum class CertificateStatus { GENERATED, REVOKED }

enum class RegistrationStatus(val label: String) {
    GOING("Going"),
    PENDING("Pending"),
    WAITLIST("Waitlist"),
    NOT_GOING("Not going")
}

enum class NotGoingReason(val label: String) {
    DECLINED("Declined"),
    CANCELLED("Cancelled")
}

enum class RegistrationSource { IMPORT, FORM }

enum class PublicEventPhase(val label: String) {
    CHECKIN_OPEN("Check-in open"),
    TODAY("Today"),
    UPCOMING("Upcoming"),
    COMPLETED("Completed"),
    PAST("Past")
}

// ───────────── Certificate ID & Completion Rules (from src/lib/certificates/*) ─────────────

object CertificateRules {
    val CERTIFICATE_ID_REGEX = Regex("^CERT-[A-Z0-9]{2,6}-\\d{4}-\\d{6,}$")
    const val MIN_COMPLETION_DAYS = 2

    fun formatCertificateId(code: String, year: Int, sequence: Int): String {
        require(sequence >= 1) { "Invalid certificate sequence" }
        return "CERT-${code.uppercase(Locale.US)}-$year-${sequence.toString().padStart(6, '0')}"
    }

    fun isCertificateIdFormat(value: String): Boolean =
        CERTIFICATE_ID_REGEX.matches(value.trim().uppercase(Locale.US))

    fun completionOffered(totalDays: Int): Boolean = totalDays >= MIN_COMPLETION_DAYS

    fun requiredDays(totalDays: Int, minDays: Int?): Int {
        if (minDays == null) return totalDays
        return minDays.coerceIn(MIN_COMPLETION_DAYS, totalDays.coerceAtLeast(MIN_COMPLETION_DAYS))
    }

    fun validateMinDays(minDays: Int?, totalDays: Int): String? {
        if (minDays == null) return null
        if (totalDays < MIN_COMPLETION_DAYS) return "A completion certificate needs an event with at least two days."
        if (minDays < MIN_COMPLETION_DAYS) return "The minimum must be at least $MIN_COMPLETION_DAYS days."
        if (minDays > totalDays) return "The minimum cannot be more than the $totalDays days of the event."
        return null
    }

    data class CompletionProgress(
        val required: Int,
        val attended: Int,
        val total: Int,
        val requirementMet: Boolean,
        val waitingForEventCompletion: Boolean,
        val available: Boolean,
        val missing: Int
    )

    fun completionProgress(
        attended: Int,
        totalDays: Int,
        minDays: Int?,
        eventCompleted: Boolean
    ): CompletionProgress {
        val req = requiredDays(totalDays, minDays)
        val clamped = attended.coerceIn(0, totalDays)
        val met = clamped >= req
        val needsCompletion = req < totalDays
        return CompletionProgress(
            required = req,
            attended = clamped,
            total = totalDays,
            requirementMet = met,
            waitingForEventCompletion = met && needsCompletion && !eventCompleted,
            available = met && (!needsCompletion || eventCompleted),
            missing = (req - clamped).coerceAtLeast(0)
        )
    }

    fun attendanceSummaryText(attended: Int, totalDays: Int): String =
        "Attended $attended of $totalDays ${if (totalDays == 1) "day" else "days"}"

    fun completionRuleText(totalDays: Int, minDays: Int?): String {
        val req = requiredDays(totalDays, minDays)
        return if (req >= totalDays) "attending all $totalDays days"
        else "attending at least $req of $totalDays days"
    }
}

// ───────────── Event Workflow & Schedule Rules (from src/features/events/state.ts & src/lib/events/schedule.ts) ─────────────

object EventWorkflow {
    val TRANSITIONS: Map<EventStatus, List<EventStatus>> = mapOf(
        EventStatus.DRAFT to listOf(EventStatus.PUBLISHED),
        EventStatus.PUBLISHED to listOf(EventStatus.DRAFT, EventStatus.ONGOING, EventStatus.ATTENDANCE_OPEN),
        EventStatus.ONGOING to listOf(EventStatus.ATTENDANCE_OPEN, EventStatus.COMPLETED),
        EventStatus.ATTENDANCE_OPEN to listOf(EventStatus.ATTENDANCE_CLOSED),
        EventStatus.ATTENDANCE_CLOSED to listOf(EventStatus.ATTENDANCE_OPEN, EventStatus.COMPLETED),
        EventStatus.COMPLETED to emptyList()
    )

    val PUBLIC_STATUSES = setOf(
        EventStatus.PUBLISHED,
        EventStatus.ONGOING,
        EventStatus.ATTENDANCE_OPEN,
        EventStatus.ATTENDANCE_CLOSED,
        EventStatus.COMPLETED
    )

    fun canTransition(from: EventStatus, to: EventStatus): Boolean =
        TRANSITIONS[from]?.contains(to) == true

    fun canOpenAttendance(status: EventStatus): Boolean =
        status == EventStatus.PUBLISHED ||
            status == EventStatus.ONGOING ||
            status == EventStatus.ATTENDANCE_OPEN ||
            status == EventStatus.ATTENDANCE_CLOSED

    fun publicEventPhase(
        startDateIso: String,
        endDateIso: String,
        status: EventStatus,
        attendanceStatus: AttendanceState,
        todayIso: String = DateUtil.todayIso()
    ): PublicEventPhase {
        if (attendanceStatus == AttendanceState.OPEN) return PublicEventPhase.CHECKIN_OPEN
        if (status == EventStatus.COMPLETED) return PublicEventPhase.COMPLETED
        if (startDateIso > todayIso) return PublicEventPhase.UPCOMING
        if (endDateIso >= todayIso) return PublicEventPhase.TODAY
        return PublicEventPhase.PAST
    }

    fun slugify(input: String): String {
        val normalized = Normalizer.normalize(input, Normalizer.Form.NFKD)
        val cleaned = normalized.replace(Regex("[^\\w\\s-]"), "")
            .trim()
            .lowercase(Locale.US)
            .replace(Regex("[\\s_-]+"), "-")
            .replace(Regex("^-+|-+$"), "")
            .take(60)
        return cleaned.ifBlank { "event" }
    }

    fun deriveCertificateCode(name: String): String {
        val words = Normalizer.normalize(name, Normalizer.Form.NFKD)
            .replace(Regex("[^A-Za-z0-9\\s]"), " ")
            .split(Regex("\\s+"))
            .filter { it.isNotBlank() && !Regex("^\\d+$").matches(it) }
        if (words.isEmpty()) return "EVT"
        if (words.size == 1) return words[0].take(3).uppercase(Locale.US).padEnd(2, 'X')
        return words.take(4).joinToString("") { it.first().uppercaseChar().toString() }
    }

    fun dayOfTotal(dayNumber: Int, totalDays: Int): String =
        if (totalDays > 1) "Day $dayNumber of $totalDays" else ""

    fun dayLabelText(dayNumber: Int, dateIso: String, label: String?, totalDays: Int): String =
        listOfNotNull(
            dayOfTotal(dayNumber, totalDays).takeIf { it.isNotBlank() },
            label?.trim()?.takeIf { it.isNotBlank() },
            DateUtil.formatLongDate(dateIso)
        ).joinToString(" · ")
}

// ───────────── Registration Rules (from src/lib/registration/state.ts) ─────────────

enum class RegistrationOpenState { OPEN, WAITLIST, FULL, CLOSED }

object RegistrationRules {
    fun evaluateState(
        enabled: Boolean,
        eventStatus: EventStatus,
        lastDayIso: String,
        capacity: Int?,
        going: Int,
        waitlistEnabled: Boolean,
        hasOnSaleTicket: Boolean,
        hasSoldOutTicket: Boolean,
        todayIso: String = DateUtil.todayIso()
    ): Pair<RegistrationOpenState, String?> {
        if (!enabled) return RegistrationOpenState.CLOSED to "Registration is closed for this event."
        if (eventStatus == EventStatus.DRAFT) return RegistrationOpenState.CLOSED to "Event is not published yet."
        if (eventStatus == EventStatus.COMPLETED) return RegistrationOpenState.CLOSED to "Event has completed."
        if (lastDayIso < todayIso) return RegistrationOpenState.CLOSED to "Event has ended."
        if (!hasOnSaleTicket && !hasSoldOutTicket) {
            return RegistrationOpenState.CLOSED to "No tickets are currently available."
        }
        val eventFull = capacity != null && going >= capacity
        return if (eventFull || !hasOnSaleTicket) {
            if (waitlistEnabled) RegistrationOpenState.WAITLIST to "Event is full — join the waitlist."
            else RegistrationOpenState.FULL to "This event is at full capacity."
        } else {
            RegistrationOpenState.OPEN to null
        }
    }

    fun statusForNewRegistration(
        state: RegistrationOpenState,
        ticketSoldOut: Boolean,
        requireApproval: Boolean
    ): Result<RegistrationStatus> = when {
        state == RegistrationOpenState.CLOSED -> Result.failure(IllegalStateException("Registration is closed."))
        state == RegistrationOpenState.WAITLIST -> Result.success(RegistrationStatus.WAITLIST)
        state == RegistrationOpenState.FULL -> Result.failure(IllegalStateException("This event is full."))
        ticketSoldOut -> Result.failure(IllegalStateException("This ticket type is sold out."))
        else -> Result.success(if (requireApproval) RegistrationStatus.PENDING else RegistrationStatus.GOING)
    }

    fun canChangeStatus(
        from: RegistrationStatus,
        to: RegistrationStatus,
        eventGoing: Int,
        eventCapacity: Int?,
        ticketGoing: Int,
        ticketCapacity: Int?,
        hasCertificates: Boolean
    ): String? {
        if (from == to) return "No status change."
        if (from == RegistrationStatus.GOING && hasCertificates) {
            return "Cannot change status after a certificate has been issued."
        }
        if (to == RegistrationStatus.GOING) {
            if (eventCapacity != null && eventGoing >= eventCapacity) return "Event capacity reached."
            if (ticketCapacity != null && ticketGoing >= ticketCapacity) return "Ticket capacity reached."
        }
        return null
    }

    fun canGuestCancel(
        allowGuestCancel: Boolean,
        status: RegistrationStatus,
        checkedIn: Boolean
    ): Boolean = allowGuestCancel && status != RegistrationStatus.NOT_GOING && !checkedIn
}

// ───────────── Certificate Template Config (from src/lib/certificates/template-config.ts) ─────────────

data class TextFieldConfig(
    val id: String,
    val type: String, // participantName, eventName, eventDate, certificateId, organization, dayLabel, attendanceSummary
    val xFraction: Float,
    val yFraction: Float,
    val widthFraction: Float,
    val heightFraction: Float,
    val fontFamily: String,
    val fontSizeSp: Float,
    val bold: Boolean,
    val colorHex: String,
    val align: String, // left, center, right
    val autoFit: Boolean = true
)

data class QrPlacementConfig(
    val enabled: Boolean,
    val xFraction: Float,
    val yFraction: Float,
    val sizeFraction: Float // relative to min(width, height)
)

data class TemplateConfig(
    val version: Int = 1,
    val fields: List<TextFieldConfig>,
    val qr: QrPlacementConfig
) {
    fun toJson(): String {
        val obj = JSONObject()
        obj.put("version", version)
        val arr = JSONArray()
        fields.forEach { f ->
            arr.put(
                JSONObject().apply {
                    put("id", f.id)
                    put("type", f.type)
                    put("x", f.xFraction.toDouble())
                    put("y", f.yFraction.toDouble())
                    put("w", f.widthFraction.toDouble())
                    put("h", f.heightFraction.toDouble())
                    put("fontFamily", f.fontFamily)
                    put("fontSize", f.fontSizeSp.toDouble())
                    put("bold", f.bold)
                    put("color", f.colorHex)
                    put("align", f.align)
                    put("autoFit", f.autoFit)
                }
            )
        }
        obj.put("fields", arr)
        obj.put(
            "qr",
            JSONObject().apply {
                put("enabled", qr.enabled)
                put("x", qr.xFraction.toDouble())
                put("y", qr.yFraction.toDouble())
                put("size", qr.sizeFraction.toDouble())
            }
        )
        return obj.toString()
    }

    companion object {
        val FONT_FAMILIES = listOf("Montserrat", "Inter", "Poppins", "Roboto")
        val FIELD_LABELS = linkedMapOf(
            "participantName" to "Participant name",
            "eventName" to "Event name",
            "eventDate" to "Event date",
            "certificateId" to "Certificate ID",
            "organization" to "Organization",
            "dayLabel" to "Day label",
            "attendanceSummary" to "Days attended"
        )
        val PREVIEW_NAMES = listOf(
            "Ali Khan",
            "Muhammad Adnan Sultan",
            "Abdul Rehman Bin Muhammad",
            "Alexandria Johnson-Smith"
        )

        fun defaultClassic(): TemplateConfig = TemplateConfig(
            fields = listOf(
                TextFieldConfig(
                    id = "title_heading",
                    type = "eventName",
                    xFraction = 0.12f, yFraction = 0.25f, widthFraction = 0.76f, heightFraction = 0.08f,
                    fontFamily = "Montserrat", fontSizeSp = 28f, bold = true,
                    colorHex = "#14463C", align = "center"
                ),
                TextFieldConfig(
                    id = "participantName",
                    type = "participantName",
                    xFraction = 0.10f, yFraction = 0.43f, widthFraction = 0.80f, heightFraction = 0.12f,
                    fontFamily = "Montserrat", fontSizeSp = 44f, bold = true,
                    colorHex = "#111827", align = "center"
                ),
                TextFieldConfig(
                    id = "eventDate",
                    type = "eventDate",
                    xFraction = 0.20f, yFraction = 0.60f, widthFraction = 0.60f, heightFraction = 0.06f,
                    fontFamily = "Inter", fontSizeSp = 18f, bold = false,
                    colorHex = "#4B5563", align = "center"
                ),
                TextFieldConfig(
                    id = "dayLabel",
                    type = "dayLabel",
                    xFraction = 0.20f, yFraction = 0.66f, widthFraction = 0.60f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 16f, bold = false,
                    colorHex = "#14463C", align = "center"
                ),
                TextFieldConfig(
                    id = "attendanceSummary",
                    type = "attendanceSummary",
                    xFraction = 0.20f, yFraction = 0.66f, widthFraction = 0.60f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 16f, bold = true,
                    colorHex = "#14463C", align = "center"
                ),
                TextFieldConfig(
                    id = "certificateId",
                    type = "certificateId",
                    xFraction = 0.10f, yFraction = 0.81f, widthFraction = 0.45f, heightFraction = 0.05f,
                    fontFamily = "Roboto", fontSizeSp = 13f, bold = false,
                    colorHex = "#4B5563", align = "left"
                )
            ),
            qr = QrPlacementConfig(enabled = true, xFraction = 0.82f, yFraction = 0.72f, sizeFraction = 0.16f)
        )

        fun defaultModern(): TemplateConfig = TemplateConfig(
            fields = listOf(
                TextFieldConfig(
                    id = "eventName",
                    type = "eventName",
                    xFraction = 0.20f, yFraction = 0.24f, widthFraction = 0.70f, heightFraction = 0.08f,
                    fontFamily = "Poppins", fontSizeSp = 28f, bold = true,
                    colorHex = "#14463C", align = "left"
                ),
                TextFieldConfig(
                    id = "participantName",
                    type = "participantName",
                    xFraction = 0.20f, yFraction = 0.42f, widthFraction = 0.72f, heightFraction = 0.12f,
                    fontFamily = "Poppins", fontSizeSp = 44f, bold = true,
                    colorHex = "#111827", align = "left"
                ),
                TextFieldConfig(
                    id = "organization",
                    type = "organization",
                    xFraction = 0.20f, yFraction = 0.55f, widthFraction = 0.60f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 16f, bold = false,
                    colorHex = "#4B5563", align = "left"
                ),
                TextFieldConfig(
                    id = "eventDate",
                    type = "eventDate",
                    xFraction = 0.20f, yFraction = 0.65f, widthFraction = 0.55f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 16f, bold = false,
                    colorHex = "#111827", align = "left"
                ),
                TextFieldConfig(
                    id = "attendanceSummary",
                    type = "attendanceSummary",
                    xFraction = 0.20f, yFraction = 0.71f, widthFraction = 0.55f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 16f, bold = true,
                    colorHex = "#14463C", align = "left"
                ),
                TextFieldConfig(
                    id = "dayLabel",
                    type = "dayLabel",
                    xFraction = 0.20f, yFraction = 0.71f, widthFraction = 0.55f, heightFraction = 0.05f,
                    fontFamily = "Inter", fontSizeSp = 15f, bold = true,
                    colorHex = "#14463C", align = "left"
                ),
                TextFieldConfig(
                    id = "certificateId",
                    type = "certificateId",
                    xFraction = 0.20f, yFraction = 0.84f, widthFraction = 0.50f, heightFraction = 0.05f,
                    fontFamily = "Roboto", fontSizeSp = 13f, bold = false,
                    colorHex = "#4B5563", align = "left"
                )
            ),
            qr = QrPlacementConfig(enabled = true, xFraction = 0.82f, yFraction = 0.73f, sizeFraction = 0.16f)
        )

        fun fromJson(json: String): TemplateConfig {
            return runCatching {
                val obj = JSONObject(json)
                val fields = mutableListOf<TextFieldConfig>()
                val arr = obj.getJSONArray("fields")
                for (i in 0 until arr.length()) {
                    val f = arr.getJSONObject(i)
                    fields.add(
                        TextFieldConfig(
                            id = f.getString("id"),
                            type = f.getString("type"),
                            xFraction = f.getDouble("x").toFloat(),
                            yFraction = f.getDouble("y").toFloat(),
                            widthFraction = f.getDouble("w").toFloat(),
                            heightFraction = f.getDouble("h").toFloat(),
                            fontFamily = f.optString("fontFamily", "Montserrat"),
                            fontSizeSp = f.optDouble("fontSize", 24.0).toFloat(),
                            bold = f.optBoolean("bold", true),
                            colorHex = f.optString("color", "#111827"),
                            align = f.optString("align", "center"),
                            autoFit = f.optBoolean("autoFit", true)
                        )
                    )
                }
                val q = obj.getJSONObject("qr")
                TemplateConfig(
                    version = obj.optInt("version", 1),
                    fields = fields.ifEmpty { defaultClassic().fields },
                    qr = QrPlacementConfig(
                        enabled = q.optBoolean("enabled", true),
                        xFraction = q.optDouble("x", 0.82).toFloat(),
                        yFraction = q.optDouble("y", 0.72).toFloat(),
                        sizeFraction = q.optDouble("size", 0.16).toFloat()
                    )
                )
            }.getOrElse { defaultClassic() }
        }
    }
}

// ───────────── Date & Security Helpers ─────────────

object DateUtil {
    private val isoFormat get() = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    private val longFormat get() = SimpleDateFormat("MMMM d, yyyy", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    private val shortFormat get() = SimpleDateFormat("MMM d", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
    private val dateTimeFormat get() = SimpleDateFormat("MMM d, yyyy · h:mm a", Locale.US)

    fun todayIso(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun currentYear(): Int = Calendar.getInstance().get(Calendar.YEAR)

    fun formatLongDate(iso: String): String =
        runCatching { longFormat.format(isoFormat.parse(iso)!!) }.getOrDefault(iso)

    fun formatShortDate(iso: String): String =
        runCatching { shortFormat.format(isoFormat.parse(iso)!!) }.getOrDefault(iso)

    fun formatDateTime(millis: Long): String = dateTimeFormat.format(Date(millis))

    fun formatDateFromMillis(millis: Long): String =
        SimpleDateFormat("MMMM d, yyyy", Locale.US).format(Date(millis))

    fun scheduleRangeText(startIso: String, endIso: String): String {
        if (startIso == endIso) return formatLongDate(startIso)
        val sy = startIso.take(4)
        val ey = endIso.take(4)
        return if (sy != ey) "${formatLongDate(startIso)} – ${formatLongDate(endIso)}"
        else "${formatShortDate(startIso)} – ${formatShortDate(endIso)}, $ey"
    }

    fun generateDateRange(startIso: String, endIso: String): Result<List<String>> {
        val sdf = isoFormat
        sdf.isLenient = false
        val start = runCatching { sdf.parse(startIso) }.getOrNull()
            ?: return Result.failure(IllegalArgumentException("Enter a valid start date (YYYY-MM-DD)."))
        val end = runCatching { sdf.parse(endIso) }.getOrNull()
            ?: return Result.failure(IllegalArgumentException("Enter a valid end date (YYYY-MM-DD)."))
        if (end.before(start)) return Result.failure(IllegalArgumentException("End date must be on or after start date."))
        val cal = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply { time = start }
        val result = mutableListOf<String>()
        while (!cal.time.after(end)) {
            if (result.size >= 31) return Result.failure(IllegalArgumentException("An event can have at most 31 days."))
            result.add(sdf.format(cal.time))
            cal.add(Calendar.DAY_OF_MONTH, 1)
        }
        return Result.success(result)
    }

    fun isValidEmail(email: String): Boolean =
        Regex("^[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}$").matches(email.trim())
}

object TokenUtil {
    private val random = SecureRandom()
    private const val ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"

    fun newId(prefix: String = "id"): String = "${prefix}_${UUID.randomUUID().toString().replace("-", "").take(16)}"

    fun newCheckInToken(length: Int = 14): String =
        buildString(length) { repeat(length) { append(ALPHABET[random.nextInt(ALPHABET.length)]) } }

    fun newOtpCode(): String = (100000 + random.nextInt(900000)).toString()

    fun hashPassword(password: String): String {
        val salt = ByteArray(16).also { random.nextBytes(it) }
        val digest = MessageDigest.getInstance("SHA-256").apply {
            update(salt)
            update(password.toByteArray(Charsets.UTF_8))
        }.digest()
        val enc = Base64.getEncoder()
        return "${enc.encodeToString(salt)}:${enc.encodeToString(digest)}"
    }

    fun verifyPassword(password: String, stored: String): Boolean {
        val parts = stored.split(":")
        if (parts.size != 2) return false
        return runCatching {
            val dec = Base64.getDecoder()
            val salt = dec.decode(parts[0])
            val expected = dec.decode(parts[1])
            val actual = MessageDigest.getInstance("SHA-256").apply {
                update(salt)
                update(password.toByteArray(Charsets.UTF_8))
            }.digest()
            MessageDigest.isEqual(expected, actual)
        }.getOrDefault(false)
    }
}
