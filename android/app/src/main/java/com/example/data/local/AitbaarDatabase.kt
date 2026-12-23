package com.example.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import com.example.domain.TemplateConfig
import com.example.domain.TokenUtil

@Database(
    entities = [
        UserEntity::class,
        OrganizerProfileEntity::class,
        EventEntity::class,
        EventDayEntity::class,
        TicketTypeEntity::class,
        ParticipantEntity::class,
        RegistrationEntity::class,
        AttendanceEntity::class,
        CertificateTemplateEntity::class,
        CertificateEntity::class,
        AuditLogEntity::class,
        CounterEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class AitbaarDatabase : RoomDatabase() {
    abstract fun dao(): AitbaarDao

    companion object {
        @Volatile private var instance: AitbaarDatabase? = null

        fun getInstance(context: Context): AitbaarDatabase =
            instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    AitbaarDatabase::class.java,
                    "aitbaar.db"
                ).fallbackToDestructiveMigration(true).build().also { instance = it }
            }
    }
}

object SeedData {
    const val DEMO_HOST_EMAIL = "host@aitbaar.test"
    const val DEMO_ADMIN_EMAIL = "admin@aitbaar.test"
    const val DEMO_PASSWORD = "password123"

    suspend fun ensureSeeded(dao: AitbaarDao) {
        if (dao.countUsers() > 0) return

        val now = System.currentTimeMillis()
        val admin = UserEntity(
            id = "user_admin",
            name = "Dev Admin",
            email = DEMO_ADMIN_EMAIL,
            passwordHash = TokenUtil.hashPassword(DEMO_PASSWORD),
            role = "ADMIN",
            emailVerified = true,
            createdAt = now - 86_400_000L * 45
        )
        val host = UserEntity(
            id = "user_host",
            name = "Dev Host",
            email = DEMO_HOST_EMAIL,
            passwordHash = TokenUtil.hashPassword(DEMO_PASSWORD),
            role = "HOST",
            emailVerified = true,
            createdAt = now - 86_400_000L * 30
        )
        dao.insertUser(admin)
        dao.insertUser(host)

        dao.insertProfile(
            OrganizerProfileEntity(
                id = "prof_dev_host",
                userId = host.id,
                slug = "dev-host",
                displayName = "Zeppelin Labs Events",
                bio = "Building high-trust community events, workshops, and hack days with verifiable proof of attendance.",
                website = "https://aitbaar.app",
                location = "Karachi"
            )
        )

        val classicTpl = CertificateTemplateEntity(
            id = "tpl_classic",
            name = "Classic Gold Crest",
            description = "Parchment background with geometric green & gold corner borders and bottom wave.",
            backgroundPreset = "classic",
            width = 1600,
            height = 1131,
            configJson = TemplateConfig.defaultClassic().toJson(),
            createdById = host.id,
            createdAt = now - 86_400_000L * 20
        )
        val modernTpl = CertificateTemplateEntity(
            id = "tpl_modern",
            name = "Modern Minimal Stripe",
            description = "Clean Swiss layout with deep forest green accent stripe and crisp typography.",
            backgroundPreset = "modern",
            width = 1600,
            height = 1131,
            configJson = TemplateConfig.defaultModern().toJson(),
            createdById = host.id,
            createdAt = now - 86_400_000L * 15
        )
        dao.insertTemplate(classicTpl)
        dao.insertTemplate(modernTpl)

        // Hack Day 2026 — single-day event with check-in open so QR & check-in work right away!
        val hackDay = EventEntity(
            id = "evt_hackday",
            name = "Hack Day 2026",
            slug = "hack-day-2026",
            description = "A full-day hands-on engineering sprint focused on civic technology, open data, and verifiable digital credentials.",
            dateIso = "2026-10-24",
            startTime = "09:00",
            endTime = "17:00",
            location = "Karachi",
            status = "ATTENDANCE_OPEN",
            attendanceToken = "devSeedToken01",
            attendanceStatus = "OPEN",
            checkInMode = "EVENT_LINK",
            certificateEnabled = true,
            certificateTemplateId = classicTpl.id,
            certificateCode = "HKD",
            registrationEnabled = true,
            registrationCapacity = 50,
            waitlistEnabled = true,
            allowGuestCancel = true,
            createdById = host.id,
            createdAt = now - 86_400_000L * 14
        )
        dao.insertEvent(hackDay)
        val hackDayDay1 = EventDayEntity(
            id = "day_hackday_1",
            eventId = hackDay.id,
            dayNumber = 1,
            dateIso = "2026-10-24",
            label = "Main Sprint",
            startTime = "09:00",
            endTime = "17:00",
            attendanceStatus = "OPEN",
            attendanceToken = "devSeedToken01"
        )
        dao.insertEventDays(listOf(hackDayDay1))

        val hackTicket = TicketTypeEntity(
            id = "tkt_hackday_std",
            eventId = hackDay.id,
            position = 0,
            name = "General Builder",
            description = "Full day access, lunch, and verified certificate eligibility.",
            capacity = 40,
            requireApproval = false
        )
        val hackVipTicket = TicketTypeEntity(
            id = "tkt_hackday_mentor",
            eventId = hackDay.id,
            position = 1,
            name = "Mentor Pass",
            description = "Requires organizer approval before confirmation.",
            capacity = 10,
            requireApproval = true
        )
        dao.insertTicket(hackTicket)
        dao.insertTicket(hackVipTicket)

        // Summit 2026 — 3-day multi-day event for per-day + completion certificate flows
        val summit = EventEntity(
            id = "evt_summit",
            name = "Summit 2026",
            slug = "summit-2026",
            description = "A three-day conference featuring workshops, engineering talks, and live product demos across Pakistan's developer ecosystem.",
            dateIso = "2026-11-05",
            location = "Lahore",
            status = "PUBLISHED",
            attendanceToken = "devSeedToken02",
            attendanceStatus = "CLOSED",
            checkInMode = "DAY_LINKS",
            certificateEnabled = true,
            certificateTemplateId = modernTpl.id,
            completionEnabled = true,
            completionTemplateId = classicTpl.id,
            completionMinDays = 2,
            certificateCode = "SMT",
            registrationEnabled = true,
            registrationCapacity = 120,
            waitlistEnabled = true,
            allowGuestCancel = true,
            createdById = host.id,
            createdAt = now - 86_400_000L * 10
        )
        dao.insertEvent(summit)
        val sDay1 = EventDayEntity("day_summit_1", summit.id, 1, "2026-11-05", "Workshops", "09:00", "17:00", "CLOSED", "smtDay1Token")
        val sDay2 = EventDayEntity("day_summit_2", summit.id, 2, "2026-11-06", "Talks", "09:00", "17:00", "CLOSED", "smtDay2Token")
        val sDay3 = EventDayEntity("day_summit_3", summit.id, 3, "2026-11-07", "Demos", "09:00", "13:00", "CLOSED", "smtDay3Token")
        dao.insertEventDays(listOf(sDay1, sDay2, sDay3))

        val summitTicket = TicketTypeEntity(
            id = "tkt_summit_std",
            eventId = summit.id,
            position = 0,
            name = "All-Access 3-Day Pass",
            description = "Includes all workshops, keynotes, and demo day.",
            capacity = 120,
            requireApproval = false
        )
        dao.insertTicket(summitTicket)

        // Exact seeded participants from prisma/seed.ts
        val ali = ParticipantEntity("p_ali", "Ali Khan", "ali.khan@example.com", "+92 300 1112233", "Zeppelin Labs", "Engineer")
        val sara = ParticipantEntity("p_sara", "Sara Ahmed", "sara.ahmed@example.com", "+92 300 4445566", "Zeppelin Labs", "Designer")
        val adnan = ParticipantEntity("p_adnan", "Muhammad Adnan Sultan", "adnan@example.com", "+92 300 7778899", "Zeppelin Labs", "Lead")
        val omar = ParticipantEntity("p_omar", "Omar Farooq", "omar@example.com", "+92 321 5556677", "Indus Tech", "Product")
        listOf(ali, sara, adnan, omar).forEach { dao.insertParticipant(it) }

        // Hack Day: Ali & Sara GOING + PRESENT, Adnan GOING + ABSENT, Omar PENDING approval
        dao.insertRegistration(RegistrationEntity("r_hd_ali", hackDay.id, ali.id, "REG-1001", hackTicket.id, "GOING", null, "IMPORT", now - 86_400_000L * 8))
        dao.insertRegistration(RegistrationEntity("r_hd_sara", hackDay.id, sara.id, "REG-1002", hackTicket.id, "GOING", null, "IMPORT", now - 86_400_000L * 7))
        dao.insertRegistration(RegistrationEntity("r_hd_adnan", hackDay.id, adnan.id, "REG-1003", hackTicket.id, "GOING", null, "FORM", now - 86_400_000L * 6))
        dao.insertRegistration(RegistrationEntity("r_hd_omar", hackDay.id, omar.id, "REG-1004", hackVipTicket.id, "PENDING", null, "FORM", now - 86_400_000L * 2))

        dao.insertAttendance(AttendanceEntity("att_hd_ali", hackDay.id, hackDayDay1.id, ali.id, "PRESENT", now - 3_600_000L * 4))
        dao.insertAttendance(AttendanceEntity("att_hd_sara", hackDay.id, hackDayDay1.id, sara.id, "PRESENT", now - 3_600_000L * 3))

        // Summit: Ali 3/3 days, Sara 2/3 days, Adnan 0/3 days
        dao.insertRegistration(RegistrationEntity("r_sm_ali", summit.id, ali.id, "SMT-1001", summitTicket.id, "GOING", null, "IMPORT", now - 86_400_000L * 8))
        dao.insertRegistration(RegistrationEntity("r_sm_sara", summit.id, sara.id, "SMT-1002", summitTicket.id, "GOING", null, "IMPORT", now - 86_400_000L * 7))
        dao.insertRegistration(RegistrationEntity("r_sm_adnan", summit.id, adnan.id, "SMT-1003", summitTicket.id, "GOING", null, "IMPORT", now - 86_400_000L * 6))

        listOf(sDay1, sDay2, sDay3).forEachIndexed { idx, d ->
            dao.insertAttendance(AttendanceEntity("att_sm_ali_${idx + 1}", summit.id, d.id, ali.id, "PRESENT", now - 86_400_000L * (5 - idx)))
        }
        listOf(sDay1, sDay2).forEachIndexed { idx, d ->
            dao.insertAttendance(AttendanceEntity("att_sm_sara_${idx + 1}", summit.id, d.id, sara.id, "PRESENT", now - 86_400_000L * (5 - idx)))
        }

        // Pre-issued sample certificate so Verify screen works immediately!
        dao.insertCertificate(
            CertificateEntity(
                id = "cert_sample_1",
                certificateId = "CERT-HKD-2026-000001",
                eventId = hackDay.id,
                participantId = ali.id,
                templateId = classicTpl.id,
                certificateType = "PARTICIPATION",
                dayId = hackDayDay1.id,
                scope = hackDayDay1.id,
                daysAttended = 1,
                totalDays = 1,
                status = "GENERATED",
                issuedAt = now - 3_600_000L * 2
            )
        )
        dao.putCounter(CounterEntity("CERT:HKD:2026", 1))

        // Initial audit trail entries
        val logs = listOf(
            AuditLogEntity("log_1", host.id, host.name, "EVENT_CREATED", "Event", hackDay.id, "Hack Day 2026 (HKD)", now - 86_400_000L * 14),
            AuditLogEntity("log_2", host.id, host.name, "TEMPLATE_CREATED", "CertificateTemplate", classicTpl.id, "Classic Gold Crest", now - 86_400_000L * 12),
            AuditLogEntity("log_3", host.id, host.name, "CSV_IMPORTED", "Event", hackDay.id, "Imported 3 participants", now - 86_400_000L * 8),
            AuditLogEntity("log_4", host.id, host.name, "ATTENDANCE_OPENED", "Event", hackDay.id, "Opened check-in for Hack Day 2026", now - 3_600_000L * 5),
            AuditLogEntity("log_5", null, "Participant (self-service)", "CERTIFICATE_GENERATED", "Certificate", "cert_sample_1", "CERT-HKD-2026-000001", now - 3_600_000L * 2)
        )
        logs.forEach { dao.insertAuditLog(it) }
    }
}
