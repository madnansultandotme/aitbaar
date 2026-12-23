package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.local.EventDayEntity
import com.example.data.local.RegistrationEntity
import com.example.domain.*
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun EventDetailScreen(
    eventId: String,
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit,
    onOpenQr: (String, String?) -> Unit,
    onOpenPublicPage: (String) -> Unit
) {
    val context = LocalContext.current
    val event = state.snapshot.events.find { it.id == eventId }
    if (event == null) {
        EmptyStateCard(title = "Event not found", icon = Icons.Outlined.EventBusy)
        return
    }
    val days = state.snapshot.daysFor(eventId)
    val regs = state.snapshot.regsFor(eventId)
    val atts = state.snapshot.attendancesFor(eventId)
    val tickets = state.snapshot.ticketsFor(eventId)
    val certs = state.snapshot.certsFor(eventId)
    val status = EventStatus.valueOf(event.status)
    val multi = days.size > 1

    val tabs = listOf("Overview", "Guests", "Attendance", "Certificate", "Registration")
    var selectedTab by remember { mutableIntStateOf(0) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
    ) {
        // Header
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 4.dp)) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("Workspace")
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    IconButton(onClick = { onOpenPublicPage(eventId) }) {
                        Icon(Icons.Outlined.OpenInNew, contentDescription = "Open public event page", tint = AitbaarBrand)
                    }
                    IconButton(onClick = { onOpenQr(eventId, null) }) {
                        Icon(Icons.Outlined.QrCode2, contentDescription = "Open Check-in QR screen", tint = AitbaarBrand)
                    }
                }
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = event.name,
                    style = MaterialTheme.typography.headlineSmall.copy(color = AitbaarInk),
                    modifier = Modifier.weight(1f)
                )
                StatusBadge(
                    text = status.label,
                    tone = when (status) {
                        EventStatus.ATTENDANCE_OPEN -> BadgeTone.OK
                        EventStatus.DRAFT -> BadgeTone.WARN
                        else -> BadgeTone.BRAND
                    }
                )
            }
            Text(
                text = "${if (multi) "${DateUtil.scheduleRangeText(days.first().dateIso, days.last().dateIso)} · ${days.size} days" else DateUtil.formatLongDate(event.dateIso)} · Code: ${event.certificateCode}",
                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
            )
        }

        ScrollableTabRow(
            selectedTabIndex = selectedTab,
            containerColor = AitbaarWhite,
            contentColor = AitbaarBrand,
            edgePadding = 16.dp
        ) {
            tabs.forEachIndexed { idx, label ->
                Tab(
                    selected = selectedTab == idx,
                    onClick = { selectedTab = idx },
                    text = { Text(label, fontWeight = if (selectedTab == idx) FontWeight.SemiBold else FontWeight.Normal) }
                )
            }
        }

        when (selectedTab) {
            0 -> OverviewTab(event.id, status, event.attendanceToken, event.description, event.location, days, regs, atts, certs.size, vm, onOpenQr)
            1 -> GuestsTab(event.id, regs, atts, state, vm) { vm.exportParticipantsCsv(context, eventId) }
            2 -> AttendanceTab(event.id, status, event.checkInMode, event.attendanceToken, days, regs, atts, state, vm, onOpenQr)
            3 -> CertificateSettingsTab(event, days.size, state, vm)
            4 -> RegistrationSettingsTab(event, tickets, state, vm)
        }
    }
}

@Composable
private fun OverviewTab(
    eventId: String,
    status: EventStatus,
    token: String,
    description: String?,
    location: String?,
    days: List<EventDayEntity>,
    regs: List<RegistrationEntity>,
    atts: List<com.example.data.local.AttendanceEntity>,
    certCount: Int,
    vm: AitbaarViewModel,
    onOpenQr: (String, String?) -> Unit
) {
    val going = regs.count { it.status == "GOING" }
    val pending = regs.count { it.status == "PENDING" }
    val present = atts.map { it.participantId }.toSet().size
    val transitions = EventWorkflow.TRANSITIONS[status].orEmpty()

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatCard("Going", "$going", hint = if (pending > 0) "$pending pending" else null, modifier = Modifier.weight(1f))
                StatCard("Present", "$present", hint = if (going > 0) "${(present * 100 / going)}% rate" else "0%", modifier = Modifier.weight(1f))
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                StatCard("Certificates", "$certCount", modifier = Modifier.weight(1f))
                StatCard("Days", "${days.size}", modifier = Modifier.weight(1f))
            }
        }
        item {
            AitbaarCard {
                Text("Check-in link token", style = MaterialTheme.typography.titleSmall)
                Spacer(Modifier.height(6.dp))
                Text(token, style = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace, color = AitbaarBrand))
                Spacer(Modifier.height(10.dp))
                AitbaarSecondaryButton("Show Projector QR Screen", icon = Icons.Outlined.QrCode2, onClick = { onOpenQr(eventId, null) }, modifier = Modifier.fillMaxWidth())
            }
        }
        item {
            AitbaarCard {
                Text("Workflow transitions", style = MaterialTheme.typography.titleSmall)
                Spacer(Modifier.height(4.dp))
                Text("Events move through controlled steps so check-in and certificates stay trustworthy.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                Spacer(Modifier.height(10.dp))
                if (transitions.isEmpty()) {
                    NoticeBanner("This event is completed. Status is locked.")
                } else {
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        transitions.forEach { target ->
                            AitbaarPrimaryButton(text = "Move to ${target.label}", onClick = { vm.transitionEvent(eventId, target) })
                        }
                    }
                }
            }
        }
        if (!description.isNullOrBlank() || !location.isNullOrBlank()) {
            item {
                AitbaarCard {
                    Text("Details", style = MaterialTheme.typography.titleSmall)
                    Spacer(Modifier.height(6.dp))
                    if (!location.isNullOrBlank()) Text("Location: $location", style = MaterialTheme.typography.bodyMedium)
                    if (!description.isNullOrBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(description, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                    }
                }
            }
        }
    }
}

@Composable
private fun GuestsTab(
    eventId: String,
    regs: List<RegistrationEntity>,
    atts: List<com.example.data.local.AttendanceEntity>,
    state: MainUiState,
    vm: AitbaarViewModel,
    onExportCsv: () -> Unit
) {
    var statusFilter by remember { mutableStateOf("GOING") }
    var search by remember { mutableStateOf("") }
    var showCsvDialog by remember { mutableStateOf(false) }

    val filtered = remember(regs, statusFilter, search, state.snapshot.participants) {
        regs.filter { r ->
            val matchesStatus = statusFilter == "ALL" || r.status == statusFilter
            val p = state.snapshot.participantById(r.participantId)
            val matchesSearch = search.isBlank() || p?.name.orEmpty().contains(search, true) || p?.email.orEmpty().contains(search, true)
            matchesStatus && matchesSearch
        }
    }
    val pendingCount = regs.count { it.status == "PENDING" }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf("GOING" to "Going", "PENDING" to "Pending", "WAITLIST" to "Waitlist", "NOT_GOING" to "Not going", "ALL" to "All").forEach { (key, label) ->
                    val count = if (key == "ALL") regs.size else regs.count { it.status == key }
                    FilterChip(
                        selected = statusFilter == key,
                        onClick = { statusFilter = key },
                        label = { Text("$label ($count)") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
            }
        }
        item {
            AitbaarTextField(search, { search = it }, "Search name or email", leadingIcon = Icons.Outlined.Search)
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                AitbaarPrimaryButton("Import CSV", icon = Icons.Outlined.UploadFile, onClick = { showCsvDialog = true }, modifier = Modifier.weight(1f))
                AitbaarSecondaryButton("Export CSV", icon = Icons.Outlined.Download, onClick = onExportCsv, modifier = Modifier.weight(1f))
            }
        }
        if (statusFilter == "PENDING" && pendingCount > 0) {
            item {
                AitbaarSecondaryButton(
                    text = "Approve All Pending ($pendingCount)",
                    icon = Icons.Outlined.DoneAll,
                    onClick = { vm.approveAllPending(eventId) },
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
        if (filtered.isEmpty()) {
            item {
                EmptyStateCard("No guests in this view", icon = Icons.Outlined.Groups)
            }
        } else {
            items(filtered, key = { it.id }) { reg ->
                val p = state.snapshot.participantById(reg.participantId) ?: return@items
                val attendedDays = atts.count { it.participantId == p.id }
                AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(p.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                            Text(p.email, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                            if (!p.organization.isNullOrBlank()) {
                                Text(p.organization, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                            }
                        }
                        StatusBadge(
                            text = RegistrationStatus.valueOf(reg.status).label,
                            tone = when (reg.status) {
                                "GOING" -> BadgeTone.OK
                                "PENDING", "WAITLIST" -> BadgeTone.WARN
                                else -> BadgeTone.NEUTRAL
                            }
                        )
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusBadge(
                            text = if (attendedDays > 0) "Attended $attendedDays d" else "Absent",
                            tone = if (attendedDays > 0) BadgeTone.BRAND else BadgeTone.NEUTRAL
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            if (reg.status != "GOING") {
                                TextButton(onClick = { vm.changeGuestStatus(reg.id, RegistrationStatus.GOING) }) {
                                    Text("Approve", color = AitbaarOk)
                                }
                            }
                            if (reg.status != "NOT_GOING") {
                                TextButton(onClick = { vm.changeGuestStatus(reg.id, RegistrationStatus.NOT_GOING, NotGoingReason.DECLINED) }) {
                                    Text("Decline", color = AitbaarBad)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCsvDialog) {
        val existingEmails = regs.mapNotNull { state.snapshot.participantById(it.participantId)?.email?.lowercase() }.toSet()
        var csvText by remember { mutableStateOf(CsvUtil.SAMPLE_CSV) }
        val preview = remember(csvText, existingEmails) { CsvUtil.parseAndValidate(csvText, existingEmails) }

        AlertDialog(
            onDismissRequest = { showCsvDialog = false },
            containerColor = AitbaarWhite,
            title = { Text("CSV Import Preview") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "Invalid & duplicate rows are flagged before anything is saved.",
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                    )
                    AitbaarTextField(csvText, { csvText = it }, "CSV data", singleLine = false, minLines = 5)
                    if (preview.headerError != null) {
                        NoticeBanner(preview.headerError, BadgeTone.BAD)
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            StatusBadge("${preview.validRows.size} valid", BadgeTone.OK)
                            StatusBadge("${preview.errorRows.size} skipped", if (preview.errorRows.isNotEmpty()) BadgeTone.WARN else BadgeTone.NEUTRAL)
                        }
                        preview.errorRows.take(3).forEach { e ->
                            Text("Row ${e.rowNumber}: ${e.error}", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad))
                        }
                    }
                }
            },
            confirmButton = {
                AitbaarPrimaryButton(
                    text = "Import ${preview.validRows.size} Rows",
                    enabled = preview.headerError == null && preview.validRows.isNotEmpty(),
                    onClick = {
                        vm.importCsvRows(eventId, preview.validRows) { showCsvDialog = false }
                    }
                )
            },
            dismissButton = { TextButton(onClick = { showCsvDialog = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun AttendanceTab(
    eventId: String,
    status: EventStatus,
    checkInMode: String,
    eventToken: String,
    days: List<EventDayEntity>,
    regs: List<RegistrationEntity>,
    atts: List<com.example.data.local.AttendanceEntity>,
    state: MainUiState,
    vm: AitbaarViewModel,
    onOpenQr: (String, String?) -> Unit
) {
    val canOpen = EventWorkflow.canOpenAttendance(status)
    var activeDayId by remember(days) { mutableStateOf(days.firstOrNull()?.id.orEmpty()) }
    val activeDay = days.find { it.id == activeDayId } ?: days.firstOrNull()
    val goingRegs = regs.filter { it.status == "GOING" }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!canOpen && status == EventStatus.DRAFT) {
            item { NoticeBanner("Publish this event from Overview before opening check-in.", BadgeTone.WARN) }
        }
        items(days, key = { it.id }) { day ->
            val isOpen = day.attendanceStatus == "OPEN"
            val dayPresent = atts.count { it.dayId == day.id }
            AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (days.size > 1) "Day ${day.dayNumber}${day.label?.let { " · $it" } ?: ""}" else "Event Check-in",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold)
                        )
                        Text(
                            "${DateUtil.formatLongDate(day.dateIso)} · $dayPresent / ${goingRegs.size} present",
                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                        )
                        Text(
                            "Token: ${if (checkInMode == "DAY_LINKS") day.attendanceToken ?: eventToken else eventToken}",
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = FontFamily.Monospace, color = AitbaarBrand)
                        )
                    }
                    StatusBadge(if (isOpen) "Open" else "Closed", if (isOpen) BadgeTone.OK else BadgeTone.NEUTRAL)
                }
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (isOpen) {
                        AitbaarDangerButton("Close Check-in", onClick = { vm.toggleDayAttendance(eventId, day.id, false) }, modifier = Modifier.weight(1f))
                    } else {
                        AitbaarPrimaryButton("Open Check-in", enabled = canOpen, onClick = { vm.toggleDayAttendance(eventId, day.id, true) }, modifier = Modifier.weight(1f))
                    }
                    AitbaarSecondaryButton("QR", icon = Icons.Outlined.QrCode2, onClick = {
                        onOpenQr(eventId, if (checkInMode == "DAY_LINKS") day.id else null)
                    })
                }
            }
        }

        if (activeDay != null) {
            item {
                Spacer(Modifier.height(4.dp))
                SectionHeader(title = "Manual attendance correction")
                if (days.size > 1) {
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        days.forEach { d ->
                            FilterChip(
                                selected = d.id == activeDay.id,
                                onClick = { activeDayId = d.id },
                                label = { Text("Day ${d.dayNumber}") },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }
                }
            }

            items(goingRegs, key = { "att_${it.id}_${activeDay.id}" }) { reg ->
                val p = state.snapshot.participantById(reg.participantId) ?: return@items
                val isPresent = atts.any { it.dayId == activeDay.id && it.participantId == p.id }
                AitbaarCard(contentPadding = PaddingValues(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(p.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Medium))
                            Text(p.email, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                        }
                        Switch(
                            checked = isPresent,
                            onCheckedChange = { checked ->
                                vm.toggleManualAttendance(eventId, activeDay.id, p.id, checked)
                            },
                            colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CertificateSettingsTab(
    event: com.example.data.local.EventEntity,
    totalDays: Int,
    state: MainUiState,
    vm: AitbaarViewModel
) {
    val templates = state.snapshot.templates
    var dayEnabled by remember(event) { mutableStateOf(event.certificateEnabled) }
    var dayTplId by remember(event) { mutableStateOf(event.certificateTemplateId ?: templates.firstOrNull()?.id) }
    var compEnabled by remember(event) { mutableStateOf(event.completionEnabled) }
    var compTplId by remember(event) { mutableStateOf(event.completionTemplateId ?: templates.firstOrNull()?.id) }
    var minDaysText by remember(event) { mutableStateOf(event.completionMinDays?.toString() ?: "") }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            AitbaarCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(if (totalDays > 1) "Per-day certificates" else "Participation certificate", style = MaterialTheme.typography.titleSmall)
                        Text("Eligible attendees generate their own PDF.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                    }
                    Switch(checked = dayEnabled, onCheckedChange = { dayEnabled = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                }
                Spacer(Modifier.height(10.dp))
                Text("Template", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    templates.forEach { tpl ->
                        FilterChip(
                            selected = dayTplId == tpl.id,
                            onClick = { dayTplId = tpl.id },
                            label = { Text(tpl.name) },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }
            }
        }
        if (totalDays >= 2) {
            item {
                AitbaarCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Completion certificate", style = MaterialTheme.typography.titleSmall)
                            Text("For attending multiple days of this event.", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                        }
                        Switch(checked = compEnabled, onCheckedChange = { compEnabled = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                    }
                    Spacer(Modifier.height(10.dp))
                    AitbaarTextField(
                        value = minDaysText,
                        onValueChange = { minDaysText = it.filter(Char::isDigit) },
                        label = "Minimum days (blank = all $totalDays days)",
                        placeholder = "2..$totalDays"
                    )
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        templates.forEach { tpl ->
                            FilterChip(
                                selected = compTplId == tpl.id,
                                onClick = { compTplId = tpl.id },
                                label = { Text(tpl.name) },
                                modifier = Modifier.heightIn(min = 48.dp)
                            )
                        }
                    }
                }
            }
        }
        item {
            AitbaarPrimaryButton(
                text = "Save Certificate Settings",
                onClick = {
                    vm.updateCertificateSettings(
                        event.id, dayEnabled, dayTplId, compEnabled, compTplId, minDaysText.toIntOrNull()
                    )
                },
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun RegistrationSettingsTab(
    event: com.example.data.local.EventEntity,
    tickets: List<com.example.data.local.TicketTypeEntity>,
    state: MainUiState,
    vm: AitbaarViewModel
) {
    var enabled by remember(event) { mutableStateOf(event.registrationEnabled) }
    var capText by remember(event) { mutableStateOf(event.registrationCapacity?.toString() ?: "") }
    var waitlist by remember(event) { mutableStateOf(event.waitlistEnabled) }
    var allowCancel by remember(event) { mutableStateOf(event.allowGuestCancel) }
    var showAddTicket by remember { mutableStateOf(false) }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            AitbaarCard {
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Text("Public registration form", style = MaterialTheme.typography.titleSmall)
                    Switch(checked = enabled, onCheckedChange = { enabled = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                }
                Spacer(Modifier.height(8.dp))
                AitbaarTextField(capText, { capText = it.filter(Char::isDigit) }, "Event capacity (blank = unlimited)")
                Spacer(Modifier.height(8.dp))
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Text("Enable waitlist when full", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = waitlist, onCheckedChange = { waitlist = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                }
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Text("Allow guests to cancel", style = MaterialTheme.typography.bodyMedium)
                    Switch(checked = allowCancel, onCheckedChange = { allowCancel = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                }
                Spacer(Modifier.height(10.dp))
                AitbaarPrimaryButton("Save Settings", onClick = {
                    vm.updateRegistrationSettings(event.id, enabled, capText.toIntOrNull(), waitlist, allowCancel)
                }, modifier = Modifier.fillMaxWidth())
            }
        }
        item {
            SectionHeader(
                title = "Ticket types",
                trailing = {
                    AitbaarSecondaryButton("Add", icon = Icons.Outlined.Add, onClick = { showAddTicket = true })
                }
            )
        }
        items(tickets, key = { it.id }) { t ->
            val tGoing = state.snapshot.ticketGoingCount(t.id)
            AitbaarCard(contentPadding = PaddingValues(14.dp)) {
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(t.name, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                        if (!t.description.isNullOrBlank()) Text(t.description, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (t.requireApproval) StatusBadge("Approval", BadgeTone.WARN)
                        StatusBadge(if (t.capacity != null) "$tGoing/${t.capacity}" else "$tGoing going", BadgeTone.NEUTRAL)
                    }
                }
            }
        }
    }

    if (showAddTicket) {
        var tName by remember { mutableStateOf("") }
        var tDesc by remember { mutableStateOf("") }
        var tCap by remember { mutableStateOf("") }
        var reqApproval by remember { mutableStateOf(false) }

        AlertDialog(
            onDismissRequest = { showAddTicket = false },
            containerColor = AitbaarWhite,
            title = { Text("Add Ticket Type") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AitbaarTextField(tName, { tName = it }, "Ticket name", placeholder = "Student Pass")
                    AitbaarTextField(tDesc, { tDesc = it }, "Description (optional)")
                    AitbaarTextField(tCap, { tCap = it.filter(Char::isDigit) }, "Capacity (optional)")
                    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                        Text("Require approval", style = MaterialTheme.typography.bodyMedium)
                        Switch(checked = reqApproval, onCheckedChange = { reqApproval = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
                    }
                }
            },
            confirmButton = {
                AitbaarPrimaryButton("Add Ticket", onClick = {
                    vm.addTicketType(event.id, tName, tDesc, tCap.toIntOrNull(), reqApproval)
                    showAddTicket = false
                })
            },
            dismissButton = { TextButton(onClick = { showAddTicket = false }) { Text("Cancel") } }
        )
    }
}
