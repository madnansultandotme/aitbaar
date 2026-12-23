package digital.zeppelinlabs.aitbaar.data.repository

import digital.zeppelinlabs.aitbaar.data.local.*
import digital.zeppelinlabs.aitbaar.domain.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import java.util.Locale

data class AitbaarSnapshot(
    val users: List<UserEntity> = emptyList(),
    val profiles: List<OrganizerProfileEntity> = emptyList(),
    val events: List<EventEntity> = emptyList(),
    val days: List<EventDayEntity> = emptyList(),
    val tickets: List<TicketTypeEntity> = emptyList(),
    val participants: List<ParticipantEntity> = emptyList(),
    val registrations: List<RegistrationEntity> = emptyList(),
    val attendances: List<AttendanceEntity> = emptyList(),
    val templates: List<CertificateTemplateEntity> = emptyList(),
    val certificates: List<CertificateEntity> = emptyList(),
    val auditLogs: List<AuditLogEntity> = emptyList()
) {
    fun daysFor(eventId: String): List<EventDayEntity> =
        days.filter { it.eventId == eventId }.sortedBy { it.dayNumber }

    fun ticketsFor(eventId: String): List<TicketTypeEntity> =
        tickets.filter { it.eventId == eventId }.sortedBy { it.position }

    fun regsFor(eventId: String): List<RegistrationEntity> =
        registrations.filter { it.eventId == eventId }

    fun goingCount(eventId: String): Int =
        registrations.count { it.eventId == eventId && it.status == "GOING" }

    fun ticketGoingCount(ticketId: String): Int =
        registrations.count { it.ticketTypeId == ticketId && it.status == "GOING" }

    fun attendancesFor(eventId: String): List<AttendanceEntity> =
        attendances.filter { it.eventId == eventId }

    fun presentParticipantCount(eventId: String): Int =
        attendances.filter { it.eventId == eventId }.map { it.participantId }.toSet().size

    fun certsFor(eventId: String): List<CertificateEntity> =
        certificates.filter { it.eventId == eventId }

    fun participantById(id: String): ParticipantEntity? =
        participants.find { it.id == id }

    fun templateById(id: String?): CertificateTemplateEntity? =
        id?.let { tid -> templates.find { it.id == tid } }

    fun userById(id: String?): UserEntity? =
        id?.let { uid -> users.find { it.id == uid } }

    fun profileByUser(userId: String): OrganizerProfileEntity? =
        profiles.find { it.userId == userId }
}

data class VerifiedCertificateInfo(
    val certificateId: String,
    val status: CertificateStatus,
    val participantName: String,
    val eventName: String,
    val certificateType: CertificateType,
    val issuedAt: Long,
    val revokedAt: Long?,
    val dayNumber: Int?,
    val dayLabel: String?,
    val dayDateIso: String?,
    val daysAttended: Int?,
    val totalDays: Int,
    val fromLiveServer: Boolean = false
)

class AitbaarRepository(
    private val dao: AitbaarDao,
    val sessionStore: SessionStore
) {
    val snapshot: Flow<AitbaarSnapshot> = combine(
        combine(dao.observeUsers(), dao.observeProfiles(), dao.observeEvents(), dao.observeAllEventDays()) { u, p, e, d ->
            listOf(u, p, e, d)
        },
        combine(dao.observeAllTickets(), dao.observeParticipants(), dao.observeAllRegistrations(), dao.observeAllAttendances()) { t, p, r, a ->
            listOf(t, p, r, a)
        },
        combine(dao.observeTemplates(), dao.observeCertificates(), dao.observeAuditLogs()) { tpl, c, l ->
            Triple(tpl, c, l)
        }
    ) { first, second, (templates, certs, logs) ->
        @Suppress("UNCHECKED_CAST")
        AitbaarSnapshot(
            users = first[0] as List<UserEntity>,
            profiles = first[1] as List<OrganizerProfileEntity>,
            events = first[2] as List<EventEntity>,
            days = first[3] as List<EventDayEntity>,
            tickets = second[0] as List<TicketTypeEntity>,
            participants = second[1] as List<ParticipantEntity>,
            registrations = second[2] as List<RegistrationEntity>,
            attendances = second[3] as List<AttendanceEntity>,
            templates = templates,
            certificates = certs,
            auditLogs = logs
        )
    }

    suspend fun ensureSeeded() {
        // Offline demo seeding intentionally removed; real event rosters are synced from the server.
    }

    // ───────────── Audit Logging ─────────────

    private suspend fun audit(
        actor: UserEntity?,
        action: String,
        entityType: String,
        entityId: String,
        metadata: String? = null
    ) {
        dao.insertAuditLog(
            AuditLogEntity(
                id = TokenUtil.newId("log"),
                userId = actor?.id,
                actorName = actor?.name ?: "Participant (self-service)",
                action = action,
                entityType = entityType,
                entityId = entityId,
                metadata = metadata
            )
        )
    }

    // ───────────── Authentication ─────────────

    suspend fun signIn(email: String, password: String): Result<UserEntity> {
        val norm = email.trim().lowercase(Locale.US)
        val user = dao.getUserByEmail(norm) ?: return Result.failure(IllegalArgumentException("No account found with that email."))
        if (user.suspendedAt != null) return Result.failure(IllegalStateException("This account is suspended. Contact platform admin."))
        if (!TokenUtil.verifyPassword(password, user.passwordHash)) {
            return Result.failure(IllegalArgumentException("Incorrect password."))
        }
        sessionStore.setActiveUserId(user.id)
        return Result.success(user)
    }

    suspend fun quickSignIn(userId: String): Result<UserEntity> {
        val user = dao.getUserById(userId) ?: return Result.failure(IllegalArgumentException("Account not found."))
        if (user.suspendedAt != null) return Result.failure(IllegalStateException("This account is suspended."))
        sessionStore.setActiveUserId(user.id)
        return Result.success(user)
    }

    suspend fun registerOrganizer(name: String, email: String, password: String): Result<UserEntity> {
        val cleanName = name.trim()
        val normEmail = email.trim().lowercase(Locale.US)
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Enter your name."))
        if (!DateUtil.isValidEmail(normEmail)) return Result.failure(IllegalArgumentException("Enter a valid email address."))
        if (password.length < 6) return Result.failure(IllegalArgumentException("Password must be at least 6 characters."))
        if (dao.getUserByEmail(normEmail) != null) return Result.failure(IllegalStateException("An account with this email already exists."))

        val user = UserEntity(
            id = TokenUtil.newId("user"),
            name = cleanName,
            email = normEmail,
            passwordHash = TokenUtil.hashPassword(password),
            role = "HOST",
            emailVerified = true
        )
        dao.insertUser(user)
        val baseSlug = EventWorkflow.slugify(cleanName)
        var slug = baseSlug
        var n = 1
        while (dao.getProfileBySlug(slug) != null) {
            n++
            slug = "$baseSlug-$n"
        }
        dao.insertProfile(
            OrganizerProfileEntity(
                id = TokenUtil.newId("prof"),
                userId = user.id,
                slug = slug,
                displayName = cleanName
            )
        )
        sessionStore.setActiveUserId(user.id)
        audit(user, "ORGANIZER_PROFILE_UPDATED", "OrganizerProfile", user.id, "Created organizer account $slug")
        return Result.success(user)
    }

    suspend fun signOut() {
        sessionStore.setActiveUserId(null)
    }

    // ───────────── Events & Schedule ─────────────

    suspend fun createEvent(
        actor: UserEntity,
        name: String,
        description: String?,
        location: String?,
        startDateIso: String,
        endDateIso: String,
        startTime: String?,
        endTime: String?,
        certificateCodeInput: String?,
        checkInMode: CheckInMode
    ): Result<EventEntity> {
        val cleanName = name.trim()
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Event name must be at least 2 characters."))
        val dateList = DateUtil.generateDateRange(startDateIso.trim(), endDateIso.trim().ifBlank { startDateIso.trim() })
            .getOrElse { return Result.failure(it) }

        val code = certificateCodeInput?.trim()?.uppercase(Locale.US)?.takeIf { it.isNotEmpty() }
            ?: EventWorkflow.deriveCertificateCode(cleanName)
        if (!Regex("^[A-Z0-9]{2,6}$").matches(code)) {
            return Result.failure(IllegalArgumentException("Certificate code must be 2–6 letters or digits."))
        }

        val baseSlug = EventWorkflow.slugify(cleanName)
        var slug = baseSlug
        var suffix = 1
        while (dao.getEventBySlug(slug) != null) {
            suffix++
            slug = "$baseSlug-$suffix"
        }

        val event = EventEntity(
            id = TokenUtil.newId("evt"),
            name = cleanName,
            slug = slug,
            description = description?.trim()?.takeIf { it.isNotEmpty() },
            dateIso = dateList.first(),
            startTime = startTime?.trim()?.takeIf { it.isNotEmpty() },
            endTime = endTime?.trim()?.takeIf { it.isNotEmpty() },
            location = location?.trim()?.takeIf { it.isNotEmpty() },
            status = "DRAFT",
            attendanceToken = TokenUtil.newCheckInToken(),
            attendanceStatus = "CLOSED",
            checkInMode = checkInMode.name,
            certificateCode = code,
            registrationEnabled = true,
            createdById = actor.id
        )
        dao.insertEvent(event)

        val dayEntities = dateList.mapIndexed { idx, iso ->
            EventDayEntity(
                id = TokenUtil.newId("day"),
                eventId = event.id,
                dayNumber = idx + 1,
                dateIso = iso,
                label = if (dateList.size > 1) "Day ${idx + 1}" else null,
                startTime = event.startTime,
                endTime = event.endTime,
                attendanceStatus = "CLOSED",
                attendanceToken = TokenUtil.newCheckInToken()
            )
        }
        dao.insertEventDays(dayEntities)

        dao.insertTicket(
            TicketTypeEntity(
                id = TokenUtil.newId("tkt"),
                eventId = event.id,
                position = 0,
                name = "Standard",
                description = "General admission"
            )
        )
        audit(actor, "EVENT_CREATED", "Event", event.id, "${event.name} (${dayEntities.size}d, $code)")
        return Result.success(event)
    }

    suspend fun transitionEventStatus(actor: UserEntity, eventId: String, target: EventStatus): Result<Unit> {
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val current = EventStatus.valueOf(event.status)
        if (!EventWorkflow.canTransition(current, target)) {
            return Result.failure(IllegalStateException("Cannot move from ${current.label} to ${target.label}."))
        }
        var nextAttendanceStatus = event.attendanceStatus
        val days = dao.getDaysForEvent(eventId)
        if (target == EventStatus.ATTENDANCE_OPEN) {
            nextAttendanceStatus = "OPEN"
            if (days.isNotEmpty() && days.none { it.attendanceStatus == "OPEN" }) {
                dao.updateEventDay(days.first().copy(attendanceStatus = "OPEN"))
            }
            audit(actor, "ATTENDANCE_OPENED", "Event", eventId, "Opened via status transition")
        } else if (target == EventStatus.ATTENDANCE_CLOSED || target == EventStatus.COMPLETED) {
            nextAttendanceStatus = "CLOSED"
            days.filter { it.attendanceStatus == "OPEN" }.forEach {
                dao.updateEventDay(it.copy(attendanceStatus = "CLOSED"))
            }
            if (target == EventStatus.ATTENDANCE_CLOSED) {
                audit(actor, "ATTENDANCE_CLOSED", "Event", eventId, "Closed via status transition")
            }
        }
        dao.updateEvent(event.copy(status = target.name, attendanceStatus = nextAttendanceStatus))
        audit(actor, "EVENT_UPDATED", "Event", eventId, "${current.label} -> ${target.label}")
        return Result.success(Unit)
    }

    suspend fun toggleDayAttendance(actor: UserEntity, eventId: String, dayId: String, open: Boolean): Result<Unit> {
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val status = EventStatus.valueOf(event.status)
        if (open && !EventWorkflow.canOpenAttendance(status)) {
            return Result.failure(IllegalStateException("Publish the event before opening check-in."))
        }
        val days = dao.getDaysForEvent(eventId)
        val day = days.find { it.id == dayId } ?: return Result.failure(IllegalArgumentException("Day not found."))

        if (open && event.checkInMode == "EVENT_LINK") {
            // Single shared link allows only one day open at a time.
            days.filter { it.id != dayId && it.attendanceStatus == "OPEN" }.forEach {
                dao.updateEventDay(it.copy(attendanceStatus = "CLOSED"))
            }
        }
        dao.updateEventDay(day.copy(attendanceStatus = if (open) "OPEN" else "CLOSED"))
        val updatedDays = dao.getDaysForEvent(eventId)
        val anyOpen = updatedDays.any { it.attendanceStatus == "OPEN" }
        val nextEventStatus = when {
            anyOpen && status != EventStatus.COMPLETED -> EventStatus.ATTENDANCE_OPEN.name
            !anyOpen && status == EventStatus.ATTENDANCE_OPEN -> EventStatus.ATTENDANCE_CLOSED.name
            else -> event.status
        }
        dao.updateEvent(event.copy(attendanceStatus = if (anyOpen) "OPEN" else "CLOSED", status = nextEventStatus))
        audit(
            actor,
            if (open) "ATTENDANCE_OPENED" else "ATTENDANCE_CLOSED",
            "EventDay",
            dayId,
            "${event.name} · Day ${day.dayNumber}"
        )
        return Result.success(Unit)
    }

    suspend fun updateCertificateSettings(
        actor: UserEntity,
        eventId: String,
        dayEnabled: Boolean,
        dayTemplateId: String?,
        completionEnabled: Boolean,
        completionTemplateId: String?,
        completionMinDays: Int?
    ): Result<Unit> {
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val totalDays = dao.getDaysForEvent(eventId).size
        if (completionEnabled) {
            CertificateRules.validateMinDays(completionMinDays, totalDays)?.let {
                return Result.failure(IllegalArgumentException(it))
            }
        }
        dao.updateEvent(
            event.copy(
                certificateEnabled = dayEnabled,
                certificateTemplateId = dayTemplateId,
                completionEnabled = completionEnabled && totalDays >= 2,
                completionTemplateId = completionTemplateId,
                completionMinDays = if (completionEnabled) completionMinDays else null
            )
        )
        audit(actor, "EVENT_UPDATED", "Event", eventId, "Updated certificate settings")
        return Result.success(Unit)
    }

    suspend fun updateRegistrationSettings(
        actor: UserEntity,
        eventId: String,
        enabled: Boolean,
        capacity: Int?,
        waitlistEnabled: Boolean,
        allowGuestCancel: Boolean
    ): Result<Unit> {
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        if (capacity != null && capacity < 1) {
            return Result.failure(IllegalArgumentException("Capacity must be at least 1."))
        }
        dao.updateEvent(
            event.copy(
                registrationEnabled = enabled,
                registrationCapacity = capacity,
                waitlistEnabled = waitlistEnabled,
                allowGuestCancel = allowGuestCancel
            )
        )
        audit(actor, "REGISTRATION_SETTINGS_UPDATED", "Event", eventId, "enabled=$enabled, cap=${capacity ?: "unlimited"}")
        return Result.success(Unit)
    }

    suspend fun addTicketType(
        actor: UserEntity,
        eventId: String,
        name: String,
        description: String?,
        capacity: Int?,
        requireApproval: Boolean
    ): Result<Unit> {
        val cleanName = name.trim()
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Ticket name is required."))
        val existing = dao.getTicketsForEvent(eventId)
        val t = TicketTypeEntity(
            id = TokenUtil.newId("tkt"),
            eventId = eventId,
            position = existing.size,
            name = cleanName,
            description = description?.trim()?.takeIf { it.isNotEmpty() },
            capacity = capacity?.takeIf { it > 0 },
            requireApproval = requireApproval
        )
        dao.insertTicket(t)
        audit(actor, "TICKET_TYPE_UPDATED", "TicketType", t.id, "Added $cleanName")
        return Result.success(Unit)
    }

    // ───────────── Registration & Guests ─────────────

    suspend fun submitPublicRegistration(
        eventId: String,
        ticketTypeId: String,
        name: String,
        email: String,
        organization: String?,
        phone: String?
    ): Result<RegistrationStatus> {
        val cleanName = name.trim()
        val normEmail = email.trim().lowercase(Locale.US)
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Enter your full name."))
        if (!DateUtil.isValidEmail(normEmail)) return Result.failure(IllegalArgumentException("Enter a valid email address."))

        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val days = dao.getDaysForEvent(eventId)
        val lastDay = days.maxOfOrNull { it.dateIso } ?: event.dateIso
        val tickets = dao.getTicketsForEvent(eventId).filter { it.hiddenAt == null }
        val ticket = tickets.find { it.id == ticketTypeId } ?: return Result.failure(IllegalArgumentException("Ticket not found."))
        val regs = dao.getRegistrationsForEvent(eventId)
        val eventGoing = regs.count { it.status == "GOING" }
        val hasOnSale = tickets.any { t ->
            t.capacity == null || regs.count { it.ticketTypeId == t.id && it.status == "GOING" } < t.capacity
        }
        val hasSoldOut = tickets.any { t ->
            t.capacity != null && regs.count { it.ticketTypeId == t.id && it.status == "GOING" } >= t.capacity
        }
        val (openState, _) = RegistrationRules.evaluateState(
            enabled = event.registrationEnabled,
            eventStatus = EventStatus.valueOf(event.status),
            lastDayIso = lastDay,
            capacity = event.registrationCapacity,
            going = eventGoing,
            waitlistEnabled = event.waitlistEnabled,
            hasOnSaleTicket = hasOnSale,
            hasSoldOutTicket = hasSoldOut
        )
        val ticketGoing = regs.count { it.ticketTypeId == ticket.id && it.status == "GOING" }
        val ticketSoldOut = ticket.capacity != null && ticketGoing >= ticket.capacity
        val outcomeStatus = RegistrationRules.statusForNewRegistration(openState, ticketSoldOut, ticket.requireApproval)
            .getOrElse { return Result.failure(it) }

        val participant = dao.getParticipantByEmail(normEmail) ?: ParticipantEntity(
            id = TokenUtil.newId("p"),
            name = cleanName,
            email = normEmail,
            phone = phone?.trim()?.takeIf { it.isNotEmpty() },
            organization = organization?.trim()?.takeIf { it.isNotEmpty() }
        ).also { dao.insertParticipant(it) }

        if (dao.getRegistration(eventId, participant.id) != null) {
            return Result.failure(IllegalStateException("This email is already registered for this event."))
        }

        val regRef = "${event.certificateCode}-${1001 + regs.size}"
        dao.insertRegistration(
            RegistrationEntity(
                id = TokenUtil.newId("reg"),
                eventId = eventId,
                participantId = participant.id,
                registrationId = regRef,
                ticketTypeId = ticket.id,
                status = outcomeStatus.name,
                source = "FORM"
            )
        )
        audit(null, "REGISTRATION_SUBMITTED", "Event", eventId, "$normEmail -> ${outcomeStatus.label}")
        return Result.success(outcomeStatus)
    }

    suspend fun changeGuestStatus(
        actor: UserEntity,
        registrationId: String,
        target: RegistrationStatus,
        reason: NotGoingReason? = null
    ): Result<Unit> {
        val reg = dao.getRegistrationById(registrationId) ?: return Result.failure(IllegalArgumentException("Registration not found."))
        val event = dao.getEventById(reg.eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val regs = dao.getRegistrationsForEvent(reg.eventId)
        val tickets = dao.getTicketsForEvent(reg.eventId)
        val ticket = tickets.find { it.id == reg.ticketTypeId }
        val hasCerts = dao.countCertificatesForRegistration(reg.eventId, reg.participantId) > 0

        val err = RegistrationRules.canChangeStatus(
            from = RegistrationStatus.valueOf(reg.status),
            to = target,
            eventGoing = regs.count { it.status == "GOING" },
            eventCapacity = event.registrationCapacity,
            ticketGoing = regs.count { it.ticketTypeId == reg.ticketTypeId && it.status == "GOING" },
            ticketCapacity = ticket?.capacity,
            hasCertificates = hasCerts
        )
        if (err != null) return Result.failure(IllegalStateException(err))

        dao.updateRegistration(
            reg.copy(
                status = target.name,
                notGoingReason = if (target == RegistrationStatus.NOT_GOING) (reason ?: NotGoingReason.DECLINED).name else null
            )
        )
        audit(actor, "REGISTRATION_STATUS_CHANGED", "Registration", reg.id, "${reg.status} -> ${target.name}")
        return Result.success(Unit)
    }

    suspend fun approveAllPending(actor: UserEntity, eventId: String): Result<Int> {
        val pending = dao.getRegistrationsForEvent(eventId).filter { it.status == "PENDING" }
        var approved = 0
        for (reg in pending) {
            if (changeGuestStatus(actor, reg.id, RegistrationStatus.GOING).isSuccess) {
                approved++
            }
        }
        return Result.success(approved)
    }

    suspend fun cancelOwnRegistration(email: String, eventId: String): Result<Unit> {
        val participant = dao.getParticipantByEmail(email.trim().lowercase(Locale.US))
            ?: return Result.failure(IllegalArgumentException("Participant not found."))
        val reg = dao.getRegistration(eventId, participant.id)
            ?: return Result.failure(IllegalArgumentException("Registration not found."))
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val checkedIn = dao.getAttendancesForEvent(eventId).any { it.participantId == participant.id }
        if (!RegistrationRules.canGuestCancel(event.allowGuestCancel, RegistrationStatus.valueOf(reg.status), checkedIn)) {
            return Result.failure(IllegalStateException("This registration cannot be cancelled."))
        }
        dao.updateRegistration(reg.copy(status = "NOT_GOING", notGoingReason = "CANCELLED"))
        audit(null, "REGISTRATION_CANCELLED", "Registration", reg.id, "${participant.email} cancelled")
        return Result.success(Unit)
    }

    suspend fun importCsvRows(actor: UserEntity, eventId: String, rows: List<CsvParticipantRow>): Result<Int> {
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val ticket = dao.getTicketsForEvent(eventId).firstOrNull()
            ?: return Result.failure(IllegalStateException("Create a ticket type first."))
        val existingCount = dao.getRegistrationsForEvent(eventId).size
        var added = 0
        rows.forEachIndexed { idx, row ->
            val email = row.email.trim().lowercase(Locale.US)
            val participant = dao.getParticipantByEmail(email) ?: ParticipantEntity(
                id = TokenUtil.newId("p"),
                name = row.name.trim(),
                email = email,
                phone = row.phone,
                organization = row.organization
            ).also { dao.insertParticipant(it) }
            if (dao.getRegistration(eventId, participant.id) == null) {
                dao.insertRegistration(
                    RegistrationEntity(
                        id = TokenUtil.newId("reg"),
                        eventId = eventId,
                        participantId = participant.id,
                        registrationId = row.registrationId ?: "${event.certificateCode}-${1001 + existingCount + idx}",
                        ticketTypeId = ticket.id,
                        status = "GOING",
                        source = "IMPORT"
                    )
                )
                added++
            }
        }
        audit(actor, "CSV_IMPORTED", "Event", eventId, "Imported $added participants")
        return Result.success(added)
    }

    // ───────────── Attendance Check-In ─────────────

    suspend fun selfCheckIn(token: String, email: String): Result<String> {
        val cleanToken = token.trim()
        val normEmail = email.trim().lowercase(Locale.US)
        if (!DateUtil.isValidEmail(normEmail)) return Result.failure(IllegalArgumentException("Enter a valid email address."))

        // Check event-level token first, then day-level token
        val dayMatch = dao.getDayByToken(cleanToken)
        val event: EventEntity
        val targetDay: EventDayEntity

        if (dayMatch != null) {
            event = dao.getEventById(dayMatch.eventId) ?: return Result.failure(IllegalArgumentException("Invalid attendance link."))
            targetDay = dayMatch
        } else {
            val localEvent = dao.getEventByToken(cleanToken)
            if (localEvent == null) {
                // Token not in local workspace — submit directly to live hosted server!
                return digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient.markAttendance(cleanToken, normEmail)
            }
            event = localEvent
            val days = dao.getDaysForEvent(event.id)
            targetDay = days.find { it.attendanceStatus == "OPEN" }
                ?: return Result.failure(IllegalStateException("Attendance is currently closed for ${event.name}."))
        }

        val owner = dao.getUserById(event.createdById)
        if (owner?.suspendedAt != null) {
            return Result.failure(IllegalStateException("This event's check-in is currently offline."))
        }
        if (targetDay.attendanceStatus != "OPEN") {
            return Result.failure(IllegalStateException("Check-in is closed for Day ${targetDay.dayNumber} of ${event.name}."))
        }

        val participant = dao.getParticipantByEmail(normEmail)
            ?: return Result.failure(IllegalStateException("No confirmed registration found for this email."))
        val reg = dao.getRegistration(event.id, participant.id)
        if (reg == null || reg.status != "GOING") {
            return Result.failure(IllegalStateException("Only confirmed (Going) guests can check in."))
        }

        val inserted = dao.insertAttendance(
            AttendanceEntity(
                id = TokenUtil.newId("att"),
                eventId = event.id,
                dayId = targetDay.id,
                participantId = participant.id,
                status = "PRESENT"
            )
        )
        if (inserted == -1L) {
            return Result.success("You are already checked in for ${event.name} (Day ${targetDay.dayNumber}).")
        }
        return Result.success("Checked in! Welcome to ${event.name} — Day ${targetDay.dayNumber}, ${participant.name}.")
    }

    suspend fun toggleManualAttendance(
        actor: UserEntity,
        eventId: String,
        dayId: String,
        participantId: String,
        present: Boolean
    ): Result<Unit> {
        val existing = dao.getAttendanceForDay(dayId, participantId)
        if (present && existing == null) {
            dao.insertAttendance(
                AttendanceEntity(
                    id = TokenUtil.newId("att"),
                    eventId = eventId,
                    dayId = dayId,
                    participantId = participantId,
                    status = "PRESENT"
                )
            )
            audit(actor, "ATTENDANCE_MANUALLY_UPDATED", "Attendance", "$dayId:$participantId", "Marked PRESENT")
        } else if (!present && existing != null) {
            dao.deleteAttendance(dayId, participantId)
            audit(actor, "ATTENDANCE_MANUALLY_UPDATED", "Attendance", "$dayId:$participantId", "Marked ABSENT")
        }
        return Result.success(Unit)
    }

    // ───────────── Certificates (Idempotent Generation, Revocation without Erasure, Public Verification) ─────────────

    suspend fun generateCertificate(
        participantEmail: String,
        eventId: String,
        type: CertificateType,
        dayId: String?
    ): Result<CertificateEntity> {
        val participant = dao.getParticipantByEmail(participantEmail.trim().lowercase(Locale.US))
            ?: return Result.failure(IllegalArgumentException("Participant not found."))
        val event = dao.getEventById(eventId) ?: return Result.failure(IllegalArgumentException("Event not found."))
        val reg = dao.getRegistration(eventId, participant.id)
        if (reg == null || reg.status != "GOING") {
            return Result.failure(IllegalStateException("Registration alone or unconfirmed status is not eligible."))
        }
        val days = dao.getDaysForEvent(eventId)
        val attendedIds = dao.getAttendancesForEvent(eventId)
            .filter { it.participantId == participant.id }
            .map { it.dayId }
            .toSet()

        val scope = if (type == CertificateType.COMPLETION) "EVENT" else (dayId ?: days.first().id)
        val existing = dao.getCertificateUnique(eventId, participant.id, type.name, scope)
        if (existing != null) return Result.success(existing)

        val templateId: String
        val daysAttendedSnapshot: Int?
        val totalDaysSnapshot: Int?

        if (type == CertificateType.COMPLETION) {
            if (!event.completionEnabled || event.completionTemplateId == null) {
                return Result.failure(IllegalStateException("Completion certificates are not enabled for this event."))
            }
            val progress = CertificateRules.completionProgress(
                attended = attendedIds.size,
                totalDays = days.size,
                minDays = event.completionMinDays,
                eventCompleted = event.status == "COMPLETED"
            )
            if (!progress.available) {
                val msg = if (progress.waitingForEventCompletion) {
                    "Completion certificate unlocks once the organizer marks the event completed."
                } else {
                    "Attend ${progress.missing} more day(s) to unlock the completion certificate."
                }
                return Result.failure(IllegalStateException(msg))
            }
            templateId = event.completionTemplateId
            daysAttendedSnapshot = attendedIds.size
            totalDaysSnapshot = days.size
        } else {
            if (!event.certificateEnabled || event.certificateTemplateId == null) {
                return Result.failure(IllegalStateException("Certificates are not enabled for this event."))
            }
            if (scope !in attendedIds) {
                return Result.failure(IllegalStateException("Attendance must be recorded on this day before generating a certificate."))
            }
            templateId = event.certificateTemplateId
            daysAttendedSnapshot = attendedIds.size
            totalDaysSnapshot = days.size
        }

        val year = DateUtil.currentYear()
        val counterKey = "CERT:${event.certificateCode}:$year"
        val nextSeq = (dao.getCounter(counterKey)?.value ?: 0) + 1
        dao.putCounter(CounterEntity(counterKey, nextSeq))
        val publicId = CertificateRules.formatCertificateId(event.certificateCode, year, nextSeq)

        val cert = CertificateEntity(
            id = TokenUtil.newId("cert"),
            certificateId = publicId,
            eventId = event.id,
            participantId = participant.id,
            templateId = templateId,
            certificateType = type.name,
            dayId = if (type == CertificateType.COMPLETION) null else scope,
            scope = scope,
            daysAttended = daysAttendedSnapshot,
            totalDays = totalDaysSnapshot,
            status = "GENERATED"
        )
        dao.insertCertificate(cert)
        audit(null, "CERTIFICATE_GENERATED", "Certificate", cert.id, "$publicId (${type.label})")
        return Result.success(cert)
    }

    suspend fun revokeCertificate(actor: UserEntity, certificatePublicId: String): Result<Unit> {
        val cert = dao.getCertificateByPublicId(certificatePublicId)
            ?: return Result.failure(IllegalArgumentException("Certificate not found."))
        if (cert.status == "REVOKED") return Result.success(Unit)
        dao.updateCertificate(cert.copy(status = "REVOKED", revokedAt = System.currentTimeMillis()))
        audit(actor, "CERTIFICATE_REVOKED", "Certificate", cert.id, "Revoked ${cert.certificateId}")
        return Result.success(Unit)
    }

    suspend fun verifyCertificate(rawId: String): VerifiedCertificateInfo? {
        val id = rawId.trim().uppercase(Locale.US)
        if (!CertificateRules.isCertificateIdFormat(id)) return null

        // 1. Check live hosted Aitbaar server first
        when (val remote = digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient.verifyCertificate(id)) {
            is digital.zeppelinlabs.aitbaar.data.remote.AitbaarRemoteClient.RemoteVerifyResult.Found -> return remote.info
            else -> Unit
        }

        // 2. Fallback to local device Room database
        val cert = dao.getCertificateByPublicId(id) ?: return null
        val participant = dao.getParticipantById(cert.participantId) ?: return null
        val event = dao.getEventById(cert.eventId) ?: return null
        val days = dao.getDaysForEvent(event.id)
        val day = cert.dayId?.let { did -> days.find { it.id == did } }
        return VerifiedCertificateInfo(
            certificateId = cert.certificateId,
            status = CertificateStatus.valueOf(cert.status),
            participantName = participant.name,
            eventName = event.name,
            certificateType = CertificateType.valueOf(cert.certificateType),
            issuedAt = cert.issuedAt,
            revokedAt = cert.revokedAt,
            dayNumber = day?.dayNumber,
            dayLabel = day?.label,
            dayDateIso = day?.dateIso,
            daysAttended = cert.daysAttended,
            totalDays = cert.totalDays ?: days.size,
            fromLiveServer = false
        )
    }

    // ───────────── Templates ─────────────

    suspend fun saveTemplate(
        actor: UserEntity,
        id: String?,
        name: String,
        description: String?,
        backgroundPreset: String,
        imageUri: String?,
        config: TemplateConfig
    ): Result<CertificateTemplateEntity> {
        val cleanName = name.trim()
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Template name is required."))
        val existing = id?.let { dao.getTemplateById(it) }
        val entity = if (existing != null) {
            existing.copy(
                name = cleanName,
                description = description?.trim()?.takeIf { it.isNotEmpty() },
                backgroundPreset = backgroundPreset,
                imageUri = imageUri,
                configJson = config.toJson()
            ).also {
                dao.updateTemplate(it)
                audit(actor, "TEMPLATE_UPDATED", "CertificateTemplate", it.id, cleanName)
            }
        } else {
            CertificateTemplateEntity(
                id = TokenUtil.newId("tpl"),
                name = cleanName,
                description = description?.trim()?.takeIf { it.isNotEmpty() },
                backgroundPreset = backgroundPreset,
                imageUri = imageUri,
                configJson = config.toJson(),
                createdById = actor.id
            ).also {
                dao.insertTemplate(it)
                audit(actor, "TEMPLATE_CREATED", "CertificateTemplate", it.id, cleanName)
            }
        }
        return Result.success(entity)
    }

    // ───────────── Organizer Profile & Admin Suspension ─────────────

    suspend fun updateOrganizerProfile(
        actor: UserEntity,
        displayName: String,
        slug: String,
        bio: String?,
        website: String?,
        location: String?
    ): Result<Unit> {
        val cleanName = displayName.trim()
        val cleanSlug = EventWorkflow.slugify(slug)
        if (cleanName.length < 2) return Result.failure(IllegalArgumentException("Display name is required."))
        val existing = dao.getProfileByUserId(actor.id)
        val clash = dao.getProfileBySlug(cleanSlug)
        if (clash != null && clash.userId != actor.id) {
            return Result.failure(IllegalStateException("That page address is already taken."))
        }
        if (existing != null) {
            dao.updateProfile(
                existing.copy(
                    displayName = cleanName,
                    slug = cleanSlug,
                    bio = bio?.trim()?.takeIf { it.isNotEmpty() },
                    website = website?.trim()?.takeIf { it.isNotEmpty() },
                    location = location?.trim()?.takeIf { it.isNotEmpty() },
                    updatedAt = System.currentTimeMillis()
                )
            )
        } else {
            dao.insertProfile(
                OrganizerProfileEntity(
                    id = TokenUtil.newId("prof"),
                    userId = actor.id,
                    slug = cleanSlug,
                    displayName = cleanName,
                    bio = bio?.trim()?.takeIf { it.isNotEmpty() },
                    website = website?.trim()?.takeIf { it.isNotEmpty() },
                    location = location?.trim()?.takeIf { it.isNotEmpty() }
                )
            )
        }
        audit(actor, "ORGANIZER_PROFILE_UPDATED", "OrganizerProfile", actor.id, "/o/$cleanSlug")
        return Result.success(Unit)
    }

    suspend fun setOrganizerSuspended(admin: UserEntity, userId: String, suspend: Boolean, reason: String?): Result<Unit> {
        val user = dao.getUserById(userId) ?: return Result.failure(IllegalArgumentException("Organizer not found."))
        if (user.role == "ADMIN") return Result.failure(IllegalStateException("Cannot suspend an admin account."))
        dao.updateUser(user.copy(suspendedAt = if (suspend) System.currentTimeMillis() else null))
        audit(
            admin,
            if (suspend) "ORGANIZER_SUSPENDED" else "ORGANIZER_REACTIVATED",
            "User",
            userId,
            reason?.trim()?.takeIf { it.isNotEmpty() } ?: if (suspend) "Suspended by admin" else "Reactivated by admin"
        )
        return Result.success(Unit)
    }

    suspend fun setParticipantSession(email: String?) {
        sessionStore.setParticipantEmail(email?.trim()?.lowercase(Locale.US))
    }
}
