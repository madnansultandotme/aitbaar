package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.*
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun PublicEventScreen(
    eventId: String,
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit,
    onOpenCheckIn: (String) -> Unit,
    onOpenCertificates: () -> Unit,
    onOpenVerify: () -> Unit
) {
    val event = state.snapshot.events.find { it.id == eventId }
    if (event == null) {
        EmptyStateCard(title = "Event not found", icon = Icons.Outlined.EventBusy)
        return
    }
    val days = state.snapshot.daysFor(eventId)
    val tickets = state.snapshot.ticketsFor(eventId).filter { it.hiddenAt == null }
    val profile = state.snapshot.profileByUser(event.createdById)
    val going = state.snapshot.goingCount(eventId)
    val startIso = days.firstOrNull()?.dateIso ?: event.dateIso
    val endIso = days.lastOrNull()?.dateIso ?: event.dateIso
    val phase = EventWorkflow.publicEventPhase(
        startIso, endIso, EventStatus.valueOf(event.status), AttendanceState.valueOf(event.attendanceStatus)
    )
    val hasOnSale = tickets.any { t -> t.capacity == null || state.snapshot.ticketGoingCount(t.id) < t.capacity }
    val hasSoldOut = tickets.any { t -> t.capacity != null && state.snapshot.ticketGoingCount(t.id) >= t.capacity }
    val (regState, regReason) = RegistrationRules.evaluateState(
        enabled = event.registrationEnabled,
        eventStatus = EventStatus.valueOf(event.status),
        lastDayIso = endIso,
        capacity = event.registrationCapacity,
        going = going,
        waitlistEnabled = event.waitlistEnabled,
        hasOnSaleTicket = hasOnSale,
        hasSoldOutTicket = hasSoldOut
    )

    var showRegisterDialog by remember { mutableStateOf(false) }
    var selectedTicketId by remember(tickets) { mutableStateOf(tickets.firstOrNull()?.id.orEmpty()) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 4.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("All events")
            }
        }

        item {
            AitbaarCard {
                StatusBadge(
                    text = phase.label,
                    tone = if (phase == PublicEventPhase.CHECKIN_OPEN) BadgeTone.OK else BadgeTone.BRAND
                )
                Spacer(Modifier.height(10.dp))
                Text(event.name, style = MaterialTheme.typography.headlineMedium.copy(color = AitbaarInk))
                if (profile != null) {
                    Spacer(Modifier.height(4.dp))
                    Text("Hosted by ${profile.displayName}", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.CalendarToday, contentDescription = null, tint = AitbaarMuted, modifier = Modifier.size(16.dp))
                    Text(
                        text = if (days.size > 1) "${DateUtil.scheduleRangeText(startIso, endIso)} · ${days.size} days"
                        else "${DateUtil.formatLongDate(event.dateIso)}${event.startTime?.let { " · $it${event.endTime?.let { e -> " – $e" } ?: ""}" } ?: ""}",
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium)
                    )
                }
                if (!event.location.isNullOrBlank()) {
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.LocationOn, contentDescription = null, tint = AitbaarMuted, modifier = Modifier.size(16.dp))
                        Text(event.location, style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium))
                    }
                }
                if (!event.description.isNullOrBlank()) {
                    Spacer(Modifier.height(12.dp))
                    Text(event.description, style = MaterialTheme.typography.bodyMedium.copy(color = AitbaarInk))
                }
            }
        }

        // Registration Card
        item {
            AitbaarCard(containerColor = AitbaarSurface) {
                Text("Registration", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(6.dp))
                if (regReason != null) {
                    NoticeBanner(
                        text = regReason,
                        tone = if (regState == RegistrationOpenState.WAITLIST) BadgeTone.WARN else BadgeTone.NEUTRAL
                    )
                } else {
                    Text(
                        text = "Choose a ticket below to register. Only confirmed guests can check in and earn certificates.",
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                    )
                }
                Spacer(Modifier.height(12.dp))
                tickets.forEach { t ->
                    val tGoing = state.snapshot.ticketGoingCount(t.id)
                    val soldOut = t.capacity != null && tGoing >= t.capacity
                    val selected = t.id == selectedTicketId
                    Surface(
                        onClick = { selectedTicketId = t.id },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        shape = RoundedCornerShape(8.dp),
                        color = if (selected) AitbaarBrandSoft else AitbaarWhite,
                        border = BorderStroke(1.dp, if (selected) AitbaarBrand else AitbaarLine)
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(t.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                                if (!t.description.isNullOrBlank()) {
                                    Text(t.description, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                                }
                                Spacer(Modifier.height(4.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (t.requireApproval) StatusBadge("Approval required", BadgeTone.WARN)
                                    if (t.capacity != null) StatusBadge("$tGoing / ${t.capacity}", if (soldOut) BadgeTone.BAD else BadgeTone.NEUTRAL)
                                    else StatusBadge("Free", BadgeTone.OK)
                                }
                            }
                            RadioButton(
                                selected = selected,
                                onClick = { selectedTicketId = t.id },
                                colors = RadioButtonDefaults.colors(selectedColor = AitbaarBrand)
                            )
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
                if (regState == RegistrationOpenState.OPEN || regState == RegistrationOpenState.WAITLIST) {
                    AitbaarPrimaryButton(
                        text = if (regState == RegistrationOpenState.WAITLIST) "Join Waitlist" else "Register Now",
                        onClick = { showRegisterDialog = true },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }

        // Multi-day schedule
        if (days.size > 1) {
            item {
                SectionHeader(title = "Schedule (${days.size} days)")
            }
            items(days, key = { it.id }) { d ->
                AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Day ${d.dayNumber}${d.label?.let { " · $it" } ?: ""}",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold)
                            )
                            Text(
                                text = "${DateUtil.formatLongDate(d.dateIso)}${d.startTime?.let { " · $it${d.endTime?.let { e -> " – $e" } ?: ""}" } ?: ""}",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                        if (d.attendanceStatus == "OPEN") {
                            StatusBadge("Check-in open", BadgeTone.OK)
                        }
                    }
                }
            }
        }

        // Attending & Check-in
        item {
            AitbaarCard {
                Text("Attending", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                if (phase == PublicEventPhase.CHECKIN_OPEN) {
                    NoticeBanner(
                        text = "Check-in is open! Use the event token or scan the organizer's QR code to mark yourself present.",
                        tone = BadgeTone.OK,
                        icon = Icons.Outlined.CheckCircle
                    )
                    Spacer(Modifier.height(10.dp))
                    val openDayToken = days.firstOrNull { it.attendanceStatus == "OPEN" }?.attendanceToken ?: event.attendanceToken
                    AitbaarPrimaryButton(
                        text = "Check In Now",
                        onClick = { onOpenCheckIn(openDayToken) },
                        icon = Icons.Outlined.QrCode2,
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    NoticeBanner(
                        text = if (phase == PublicEventPhase.COMPLETED || phase == PublicEventPhase.PAST) {
                            "Check-in for this event has ended."
                        } else {
                            "Check-in opens at the event. The organizer shares a QR code and link on site."
                        }
                    )
                }
            }
        }

        // Certificates
        if (event.certificateEnabled || event.completionEnabled) {
            item {
                AitbaarCard {
                    Text("Certificates", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    val msg = if (days.size > 1) {
                        buildString {
                            if (event.certificateEnabled) append("Attendees earn a certificate for each attended day. ")
                            if (event.completionEnabled) append("Completion certificate unlocks after ${CertificateRules.completionRuleText(days.size, event.completionMinDays)}. ")
                            append("Registration alone is not enough.")
                        }
                    } else {
                        "People whose attendance is recorded can generate their own PDF certificate. Registration alone is not enough."
                    }
                    Text(msg, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        AitbaarSecondaryButton("Get Certificate", onClick = onOpenCertificates, modifier = Modifier.weight(1f))
                        AitbaarSecondaryButton("Verify", onClick = onOpenVerify, modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }

    if (showRegisterDialog && selectedTicketId.isNotBlank()) {
        var name by remember { mutableStateOf("") }
        var email by remember { mutableStateOf("") }
        var org by remember { mutableStateOf("") }
        var phone by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showRegisterDialog = false },
            containerColor = AitbaarWhite,
            title = { Text("Register for ${event.name}", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AitbaarTextField(name, { name = it }, "Full name", placeholder = "e.g. Ayesha Khan")
                    AitbaarTextField(email, { email = it }, "Email address", placeholder = "you@example.com")
                    AitbaarTextField(org, { org = it }, "Organization (optional)")
                    AitbaarTextField(phone, { phone = it }, "Phone (optional)")
                }
            },
            confirmButton = {
                AitbaarPrimaryButton("Submit", onClick = {
                    vm.submitPublicRegistration(eventId, selectedTicketId, name, email, org, phone) {
                        showRegisterDialog = false
                    }
                })
            },
            dismissButton = {
                TextButton(onClick = { showRegisterDialog = false }) { Text("Cancel") }
            }
        )
    }
}
