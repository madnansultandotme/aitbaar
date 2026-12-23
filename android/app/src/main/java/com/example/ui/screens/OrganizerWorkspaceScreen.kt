package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.local.EventEntity
import com.example.domain.*
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun OrganizerWorkspaceScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onOpenEvent: (String) -> Unit,
    onOpenQr: (String) -> Unit,
    onOpenTemplates: () -> Unit,
    onOpenCertificates: () -> Unit,
    onOpenAdmin: () -> Unit,
    onSignOut: () -> Unit
) {
    val user = state.activeUser ?: return
    val myEvents = if (user.role == "ADMIN") state.snapshot.events else state.snapshot.events.filter { it.createdById == user.id }
    val profile = state.snapshot.profileByUser(user.id)
    val liveEvents = myEvents.filter { it.attendanceStatus == "OPEN" }
    val totalRegs = myEvents.sumOf { state.snapshot.goingCount(it.id) }
    val totalPresent = myEvents.sumOf { state.snapshot.presentParticipantCount(it.id) }
    val totalCerts = myEvents.sumOf { state.snapshot.certsFor(it.id).size }

    var showCreateEvent by remember { mutableStateOf(false) }
    var showProfileDialog by remember { mutableStateOf(false) }
    var search by remember { mutableStateOf("") }

    val filteredEvents = remember(myEvents, search) {
        if (search.isBlank()) myEvents
        else myEvents.filter { it.name.contains(search, ignoreCase = true) || it.location.orEmpty().contains(search, ignoreCase = true) }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("ORGANIZER WORKSPACE", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarBrand, fontWeight = FontWeight.Bold))
                    Text("Welcome, ${user.name.substringBefore(" ")}", style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = profile?.let { "/o/${it.slug} · ${it.displayName}" } ?: user.email,
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                    )
                }
                TextButton(onClick = onSignOut) { Text("Sign out", color = AitbaarMuted) }
            }
        }

        // Action row
        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                AitbaarPrimaryButton("New Event", icon = Icons.Outlined.Add, onClick = { showCreateEvent = true })
                AitbaarSecondaryButton("Templates", icon = Icons.Outlined.Style, onClick = onOpenTemplates)
                AitbaarSecondaryButton("Issued Certs", icon = Icons.Outlined.WorkspacePremium, onClick = onOpenCertificates)
                AitbaarSecondaryButton("Public Page", icon = Icons.Outlined.Edit, onClick = { showProfileDialog = true })
                if (user.role == "ADMIN") {
                    AitbaarSecondaryButton("Platform Admin", icon = Icons.Outlined.AdminPanelSettings, onClick = onOpenAdmin)
                }
            }
        }

        // KPI grid
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatCard("Events", "${myEvents.size}", icon = Icons.Outlined.Event, modifier = Modifier.weight(1f))
                    StatCard("Going", "$totalRegs", hint = "Confirmed guests", icon = Icons.Outlined.Groups, modifier = Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    StatCard("Present", "$totalPresent", hint = "Checked in", icon = Icons.Outlined.HowToReg, modifier = Modifier.weight(1f))
                    StatCard("Certificates", "$totalCerts", hint = "Issued", icon = Icons.Outlined.WorkspacePremium, modifier = Modifier.weight(1f))
                }
            }
        }

        // Live check-in banner
        if (liveEvents.isNotEmpty()) {
            item {
                SectionHeader(title = "Check-in open now")
            }
            items(liveEvents, key = { "live_${it.id}" }) { evt ->
                AitbaarCard(
                    borderColor = AitbaarOkBorder,
                    containerColor = AitbaarOkSoft.copy(alpha = 0.55f),
                    contentPadding = PaddingValues(14.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(evt.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold, color = AitbaarInk))
                            Text(
                                "${state.snapshot.presentParticipantCount(evt.id)} of ${state.snapshot.goingCount(evt.id)} checked in",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarOk)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            AitbaarSecondaryButton("QR", icon = Icons.Outlined.QrCode2, onClick = { onOpenQr(evt.id) })
                            AitbaarPrimaryButton("Open", onClick = { onOpenEvent(evt.id) })
                        }
                    }
                }
            }
        }

        // Events list
        item {
            SectionHeader(title = "Your events", description = "Tap an event to manage guests, attendance, QR, and certificates.")
            Spacer(Modifier.height(8.dp))
            AitbaarTextField(
                value = search,
                onValueChange = { search = it },
                label = "Search events",
                leadingIcon = Icons.Outlined.Search
            )
        }

        if (filteredEvents.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No events yet",
                    description = "Create a single-day or multi-day event to get started.",
                    icon = Icons.Outlined.Event,
                    action = { AitbaarPrimaryButton("Create Event", onClick = { showCreateEvent = true }) }
                )
            }
        } else {
            items(filteredEvents, key = { it.id }) { evt ->
                OrganizerEventRow(evt, state) { onOpenEvent(evt.id) }
            }
        }
    }

    if (showCreateEvent) {
        CreateEventDialog(
            onDismiss = { showCreateEvent = false },
            onCreate = { name, desc, loc, start, end, startT, endT, code, mode ->
                vm.createEvent(name, desc, loc, start, end, startT, endT, code, mode) { created ->
                    showCreateEvent = false
                    onOpenEvent(created.id)
                }
            }
        )
    }

    if (showProfileDialog) {
        var displayName by remember { mutableStateOf(profile?.displayName ?: user.name) }
        var slug by remember { mutableStateOf(profile?.slug ?: EventWorkflow.slugify(user.name)) }
        var bio by remember { mutableStateOf(profile?.bio.orEmpty()) }
        var location by remember { mutableStateOf(profile?.location.orEmpty()) }
        var website by remember { mutableStateOf(profile?.website.orEmpty()) }

        AlertDialog(
            onDismissRequest = { showProfileDialog = false },
            containerColor = AitbaarWhite,
            title = { Text("Organizer Public Page") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AitbaarTextField(displayName, { displayName = it }, "Display name")
                    AitbaarTextField(slug, { slug = it }, "Page slug (/o/...)")
                    AitbaarTextField(location, { location = it }, "Location")
                    AitbaarTextField(website, { website = it }, "Website")
                    AitbaarTextField(bio, { bio = it }, "Bio", singleLine = false, minLines = 2)
                }
            },
            confirmButton = {
                AitbaarPrimaryButton("Save", onClick = {
                    vm.updateProfile(displayName, slug, bio, website, location)
                    showProfileDialog = false
                })
            },
            dismissButton = {
                TextButton(onClick = { showProfileDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun OrganizerEventRow(event: EventEntity, state: MainUiState, onClick: () -> Unit) {
    val days = state.snapshot.daysFor(event.id)
    val going = state.snapshot.goingCount(event.id)
    val pending = state.snapshot.regsFor(event.id).count { it.status == "PENDING" }
    val present = state.snapshot.presentParticipantCount(event.id)
    val certs = state.snapshot.certsFor(event.id).size
    val status = EventStatus.valueOf(event.status)
    val tone = when (status) {
        EventStatus.ATTENDANCE_OPEN -> BadgeTone.OK
        EventStatus.PUBLISHED, EventStatus.ONGOING -> BadgeTone.BRAND
        EventStatus.DRAFT -> BadgeTone.WARN
        else -> BadgeTone.NEUTRAL
    }

    AitbaarCard(onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(event.name, style = MaterialTheme.typography.titleMedium.copy(color = AitbaarBrand, fontWeight = FontWeight.SemiBold))
                Text(
                    text = "${if (days.size > 1) "${DateUtil.scheduleRangeText(days.first().dateIso, days.last().dateIso)} · ${days.size}d" else DateUtil.formatLongDate(event.dateIso)}${event.location?.let { " · $it" } ?: ""}",
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
            }
            StatusBadge(status.label, tone)
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            MiniStat("Going", going.toString())
            MiniStat("Present", present.toString())
            MiniStat("Certs", certs.toString())
            if (pending > 0) StatusBadge("$pending pending", BadgeTone.WARN)
        }
    }
}

@Composable
private fun MiniStat(label: String, value: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(value, style = MaterialTheme.typography.labelMedium.copy(color = AitbaarInk, fontWeight = FontWeight.Bold))
        Text(label, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
    }
}

@Composable
private fun CreateEventDialog(
    onDismiss: () -> Unit,
    onCreate: (String, String?, String?, String, String, String?, String?, String?, CheckInMode) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var startDate by remember { mutableStateOf("2026-12-28") }
    var endDate by remember { mutableStateOf("2026-12-28") }
    var startTime by remember { mutableStateOf("09:00") }
    var endTime by remember { mutableStateOf("17:00") }
    var code by remember { mutableStateOf("") }
    var mode by remember { mutableStateOf(CheckInMode.EVENT_LINK) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AitbaarWhite,
        title = { Text("Create Event") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                AitbaarTextField(name, { name = it }, "Event name", placeholder = "Civic Tech Summit")
                AitbaarTextField(location, { location = it }, "Location", placeholder = "Karachi")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AitbaarTextField(startDate, { startDate = it }, "Start date", placeholder = "YYYY-MM-DD", modifier = Modifier.weight(1f))
                    AitbaarTextField(endDate, { endDate = it }, "End date", placeholder = "YYYY-MM-DD", modifier = Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    AitbaarTextField(startTime, { startTime = it }, "Start time", placeholder = "09:00", modifier = Modifier.weight(1f))
                    AitbaarTextField(endTime, { endTime = it }, "End time", placeholder = "17:00", modifier = Modifier.weight(1f))
                }
                AitbaarTextField(code, { code = it.uppercase() }, "Certificate code (optional)", placeholder = "Auto from name")
                AitbaarTextField(description, { description = it }, "Description", singleLine = false, minLines = 2)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = mode == CheckInMode.EVENT_LINK,
                        onClick = { mode = CheckInMode.EVENT_LINK },
                        label = { Text("One link") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                    FilterChip(
                        selected = mode == CheckInMode.DAY_LINKS,
                        onClick = { mode = CheckInMode.DAY_LINKS },
                        label = { Text("Link per day") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
            }
        },
        confirmButton = {
            AitbaarPrimaryButton("Create", onClick = {
                onCreate(name, description, location, startDate, endDate, startTime, endTime, code, mode)
            })
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
