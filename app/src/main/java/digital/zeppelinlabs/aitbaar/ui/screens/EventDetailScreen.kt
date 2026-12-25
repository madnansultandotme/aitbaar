package digital.zeppelinlabs.aitbaar.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import digital.zeppelinlabs.aitbaar.domain.AitbaarConfig
import digital.zeppelinlabs.aitbaar.domain.DateUtil
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.MainUiState
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*
import digital.zeppelinlabs.aitbaar.util.QrGenerator
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private enum class EventDetailTab(val label: String) {
    OVERVIEW("Overview"),
    SCHEDULE("Schedule"),
    GUESTS("Guests")
}

@Composable
fun EventDetailScreen(
    eventId: String,
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit,
    onOpenDoorCheckIn: (String) -> Unit
) {
    val ctx = LocalContext.current
    val cachedEvent = state.offlineEvents.find { it.id == eventId }
    val detail = state.eventDetails[eventId]
    val cachedDays by remember(eventId) { vm.observeOfflineDays(eventId) }.collectAsStateWithLifecycle(emptyList())
    val cachedGuests by remember(eventId) { vm.observeOfflineGuests(eventId) }.collectAsStateWithLifecycle(emptyList())
    val cachedAttendances by remember(eventId) { vm.observeOfflineAttendance(eventId) }.collectAsStateWithLifecycle(emptyList())
    val pendingMutations by remember(eventId) { vm.observePendingForEvent(eventId) }.collectAsStateWithLifecycle(emptyList())

    var selectedTab by remember { mutableStateOf(EventDetailTab.OVERVIEW) }
    var guestSearch by remember { mutableStateOf("") }
    var showQrDialog by remember { mutableStateOf(false) }

    LaunchedEffect(eventId, state.isOnline) {
        if (state.isOnline) {
            vm.loadEventDetail(eventId)
        }
    }

    val eventName = detail?.name ?: cachedEvent?.name ?: "Event"
    val eventDateIso = detail?.dateIso ?: cachedEvent?.dateIso.orEmpty()
    val eventLocation = detail?.location ?: cachedEvent?.location
    val eventStatus = detail?.status ?: cachedEvent?.status ?: "DRAFT"
    val attendanceStatus = detail?.attendanceStatus ?: cachedEvent?.attendanceStatus ?: "CLOSED"
    val attendanceToken = detail?.attendanceToken?.takeIf { it.isNotBlank() } ?: cachedEvent?.attendanceToken.orEmpty()
    val certificateCode = detail?.certificateCode ?: cachedEvent?.certificateCode.orEmpty()
    val registeredCount = detail?.registered ?: cachedEvent?.registrationsCount ?: cachedGuests.size
    val presentCount = detail?.present ?: cachedEvent?.presentCount ?: cachedAttendances.map { it.participantId }.distinct().size
    val certificatesCount = detail?.certificates ?: cachedEvent?.certificatesCount ?: 0
    val eligibleCount = detail?.eligible ?: 0
    val pendingApprovals = detail?.pending ?: 0
    val waitlistCount = detail?.waitlist ?: 0
    val totalDaysCount = detail?.days?.size ?: cachedDays.size.coerceAtLeast(cachedEvent?.daysCount ?: 1)
    val isAttendanceOpen = attendanceStatus == "OPEN"
    val isSyncing = state.syncingEventId == eventId
    val isLoadingDetail = state.loadingEventDetailId == eventId
    val pendingQueueCount = pendingMutations.count { it.syncState == "PENDING" }
    val turnoutPct = if (registeredCount > 0) ((presentCount * 100f) / registeredCount).toInt().coerceIn(0, 100) else 0

    val filteredGuests = remember(cachedGuests, guestSearch) {
        val q = guestSearch.trim().lowercase(Locale.US)
        if (q.isEmpty()) cachedGuests
        else cachedGuests.filter {
            it.name.lowercase(Locale.US).contains(q) ||
                it.email.lowercase(Locale.US).contains(q) ||
                it.registrationId.lowercase(Locale.US).contains(q) ||
                it.organization.orEmpty().lowercase(Locale.US).contains(q)
        }
    }

    val presentParticipantIds = remember(cachedAttendances) {
        cachedAttendances.filter { it.present }.map { it.participantId }.toSet()
    }

    fun openUrl(url: String) {
        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    }

    fun copyUrl(label: String, url: String) {
        val clipboard = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText(label, url))
        vm.showMessage("$label copied to clipboard")
    }

    fun shareUrl(label: String, url: String) {
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, eventName)
            putExtra(Intent.EXTRA_TEXT, "$label — $eventName\n$url")
        }
        ctx.startActivity(Intent.createChooser(send, "Share $label"))
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarCanvas)
    ) {
        // Emerald hero header
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(AitbaarBrand, AitbaarBrandHover)
                    )
                )
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("event_detail_back_button")
                    ) {
                        Icon(
                            Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = "Back to events",
                            tint = AitbaarWhite
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (isLoadingDetail) {
                            CircularProgressIndicator(
                                color = AitbaarWhite,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                        IconButton(
                            onClick = {
                                vm.loadEventDetail(eventId)
                                vm.downloadEventRoster(eventId)
                            },
                            enabled = state.isOnline && !isSyncing,
                            modifier = Modifier.testTag("event_detail_refresh_button")
                        ) {
                            Icon(Icons.Outlined.Refresh, contentDescription = "Refresh event", tint = AitbaarWhite)
                        }
                        IconButton(
                            onClick = { openUrl(AitbaarConfig.organizerEventUrl(eventId)) },
                            modifier = Modifier.testTag("event_detail_open_web_button")
                        ) {
                            Icon(Icons.Outlined.OpenInNew, contentDescription = "Open in Web Studio", tint = AitbaarWhite)
                        }
                    }
                }

                Column(
                    modifier = Modifier.padding(horizontal = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        StatusBadge(
                            text = if (isAttendanceOpen) "Check-in Open" else eventStatus,
                            tone = if (isAttendanceOpen) BadgeTone.OK else BadgeTone.NEUTRAL,
                            dot = true,
                            pulse = isAttendanceOpen
                        )
                        if (pendingQueueCount > 0) {
                            StatusBadge("$pendingQueueCount queued", BadgeTone.WARN, dot = true)
                        }
                    }
                    Text(
                        text = eventName,
                        style = MaterialTheme.typography.headlineSmall.copy(
                            color = AitbaarWhite,
                            fontWeight = FontWeight.Bold
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (eventDateIso.isNotBlank()) {
                            Text(
                                text = DateUtil.formatLongDate(eventDateIso),
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarWhite.copy(alpha = 0.85f))
                            )
                        }
                        eventLocation?.takeIf { it.isNotBlank() }?.let {
                            Text(
                                text = "· $it",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarWhite.copy(alpha = 0.85f)),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                    if (registeredCount > 0) {
                        Spacer(Modifier.height(4.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "$presentCount of $registeredCount checked in",
                                style = MaterialTheme.typography.labelSmall.copy(color = AitbaarWhite.copy(alpha = 0.9f))
                            )
                            Text(
                                text = "$turnoutPct%",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = AitbaarWhite,
                                    fontWeight = FontWeight.Bold,
                                    fontFeatureSettings = "tnum"
                                )
                            )
                        }
                        AttendanceProgressBar(
                            present = presentCount,
                            total = registeredCount,
                            trackColor = AitbaarWhite.copy(alpha = 0.22f),
                            barColor = AitbaarWhite
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                }
            }
        }

        // Pill section tabs
        Surface(color = AitbaarWhite, shadowElevation = 1.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                EventDetailTab.entries.forEach { tab ->
                    val selected = selectedTab == tab
                    FilterChip(
                        selected = selected,
                        onClick = { selectedTab = tab },
                        label = {
                            val label = when (tab) {
                                EventDetailTab.SCHEDULE -> "${tab.label} ($totalDaysCount)"
                                EventDetailTab.GUESTS -> "${tab.label} (${cachedGuests.size})"
                                EventDetailTab.OVERVIEW -> tab.label
                            }
                            Text(label, fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium)
                        },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = AitbaarBrand,
                            selectedLabelColor = AitbaarWhite
                        ),
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .testTag("event_detail_tab_${tab.name.lowercase()}")
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (!state.isOnline) {
                item {
                    NoticeBanner(
                        text = "Offline mode. Showing your cached event snapshot. Door check-in continues to save locally.",
                        tone = BadgeTone.WARN,
                        icon = Icons.Outlined.WifiOff
                    )
                }
            }

            when (selectedTab) {
                EventDetailTab.OVERVIEW -> {
                    // KPI grid
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                StatCard(
                                    label = "Going",
                                    value = registeredCount.toString(),
                                    hint = when {
                                        pendingApprovals > 0 -> "$pendingApprovals pending"
                                        waitlistCount > 0 -> "$waitlistCount waitlisted"
                                        else -> "Confirmed"
                                    },
                                    icon = Icons.Outlined.People,
                                    modifier = Modifier.weight(1f)
                                )
                                StatCard(
                                    label = "Present",
                                    value = presentCount.toString(),
                                    hint = "$turnoutPct% turnout",
                                    icon = Icons.Outlined.HowToReg,
                                    accentColor = AitbaarOk,
                                    accentSoft = AitbaarOkSoft,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                StatCard(
                                    label = if (totalDaysCount > 1) "All Days" else "Eligible",
                                    value = if (totalDaysCount > 1) (detail?.attendedAllDays ?: 0).toString() else eligibleCount.toString(),
                                    hint = if (totalDaysCount > 1) "of $totalDaysCount days" else if (detail?.certificateEnabled == false) "Enable on web" else "Ready for PDF",
                                    icon = Icons.Outlined.CheckCircle,
                                    modifier = Modifier.weight(1f)
                                )
                                StatCard(
                                    label = "Certificates",
                                    value = certificatesCount.toString(),
                                    hint = if (certificateCode.isNotBlank()) "Code: $certificateCode" else "Issued",
                                    icon = Icons.Outlined.WorkspacePremium,
                                    accentColor = AitbaarGoldAccent,
                                    accentSoft = AitbaarGoldSoft,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }

                    if (pendingApprovals > 0) {
                        item {
                            AitbaarCard(containerColor = AitbaarWarnSoft, borderColor = AitbaarWarnBorder) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f).padding(end = 10.dp)) {
                                        Text(
                                            "$pendingApprovals registration(s) pending approval",
                                            style = MaterialTheme.typography.titleSmall.copy(color = AitbaarWarn, fontWeight = FontWeight.Bold)
                                        )
                                        Text(
                                            "Review and approve attendees on the web dashboard.",
                                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarWarn)
                                        )
                                    }
                                    AitbaarSecondaryButton(
                                        text = "Review",
                                        onClick = { openUrl("${AitbaarConfig.organizerEventParticipantsUrl(eventId)}?tab=pending") }
                                    )
                                }
                            }
                        }
                    }

                    // 2x2 Quick Actions grid
                    item {
                        SectionHeader(eyebrow = "Field Actions", title = "Quick controls")
                    }
                    item {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ActionTileCard(
                                    title = "Door Check-In",
                                    subtitle = "QR & offline list",
                                    icon = Icons.Outlined.QrCodeScanner,
                                    onClick = { onOpenDoorCheckIn(eventId) },
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("event_detail_door_checkin_tile")
                                )
                                ActionTileCard(
                                    title = if (isSyncing) "Syncing..." else if (cachedEvent?.lastSyncedAt != null) "Sync Roster" else "Download",
                                    subtitle = cachedEvent?.lastSyncedAt?.let { formatDetailTime(it) } ?: "Cache offline",
                                    icon = Icons.Outlined.CloudDownload,
                                    onClick = { vm.downloadEventRoster(eventId) },
                                    enabled = state.isOnline && !isSyncing,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                ActionTileCard(
                                    title = if (isAttendanceOpen) "Close Check-In" else "Open Check-In",
                                    subtitle = if (isAttendanceOpen) "Live now" else "Currently closed",
                                    icon = if (isAttendanceOpen) Icons.Outlined.StopCircle else Icons.Outlined.PlayCircle,
                                    onClick = { vm.toggleLiveEventAttendance(eventId, !isAttendanceOpen) },
                                    enabled = state.isOnline,
                                    accentColor = if (isAttendanceOpen) AitbaarBad else AitbaarOk,
                                    accentSoft = if (isAttendanceOpen) AitbaarBadSoft else AitbaarOkSoft,
                                    modifier = Modifier.weight(1f)
                                )
                                ActionTileCard(
                                    title = "Check-In QR",
                                    subtitle = if (attendanceToken.isNotBlank()) "Show & share" else "Sync first",
                                    icon = Icons.Outlined.QrCode2,
                                    onClick = { showQrDialog = true },
                                    enabled = attendanceToken.isNotBlank(),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }

                    // Share link block
                    if (attendanceToken.isNotBlank()) {
                        item {
                            val checkInUrl = AitbaarConfig.attendanceUrl(attendanceToken)
                            LinkShareRow(
                                label = "Attendee Check-In Link",
                                url = checkInUrl,
                                badgeText = if (isAttendanceOpen) "Open" else "Closed",
                                badgeTone = if (isAttendanceOpen) BadgeTone.OK else BadgeTone.NEUTRAL,
                                onCopy = { copyUrl("Check-in link", checkInUrl) },
                                onShare = { shareUrl("Check-in link", checkInUrl) },
                                onOpen = { openUrl(checkInUrl) }
                            )
                        }
                    }

                    // Event Info card
                    detail?.description?.let { desc ->
                        item {
                            AitbaarCard {
                                Text(
                                    "About this event",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                                )
                                Spacer(Modifier.height(6.dp))
                                Text(desc, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted, lineHeight = 19.sp))
                            }
                        }
                    }

                    // Web Studio shortcuts for web-only organizer workflows
                    item {
                        SectionHeader(
                            eyebrow = "Web Studio",
                            title = "Advanced event tools",
                            description = "Open directly in your browser for desktop-class editing."
                        )
                    }
                    item {
                        AitbaarCard(contentPadding = PaddingValues(vertical = 4.dp)) {
                            StudioLinkRow(
                                icon = Icons.Outlined.UploadFile,
                                title = "Participants, Approvals & CSV Import",
                                subtitle = "Manage forms, waitlists, tickets & bulk imports",
                                onClick = { openUrl(AitbaarConfig.organizerEventParticipantsUrl(eventId)) }
                            )
                            HorizontalDivider(color = AitbaarLine)
                            StudioLinkRow(
                                icon = Icons.Outlined.Draw,
                                title = "Certificate Template Designer",
                                subtitle = if (detail?.hasDayTemplate == true) "Day template configured" else "Configure certificate background & layout",
                                onClick = { openUrl(AitbaarConfig.organizerEventCertificatesUrl(eventId)) }
                            )
                            HorizontalDivider(color = AitbaarLine)
                            StudioLinkRow(
                                icon = Icons.Outlined.Tune,
                                title = "Event Settings & Workflow",
                                subtitle = "Edit schedule days, publish status & public page",
                                onClick = { openUrl(AitbaarConfig.organizerEventUrl(eventId)) }
                            )
                        }
                    }
                }

                EventDetailTab.SCHEDULE -> {
                    if (detail != null && detail.days.isNotEmpty()) {
                        items(detail.days, key = { it.id }) { day ->
                            val isOpen = day.attendanceStatus == "OPEN"
                            AitbaarCard(onClick = { onOpenDoorCheckIn(eventId) }) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = day.label?.takeIf { it.isNotBlank() }?.let { "Day ${day.dayNumber} · $it" }
                                                ?: "Day ${day.dayNumber}",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                        )
                                        Spacer(Modifier.height(2.dp))
                                        Text(
                                            text = buildString {
                                                append(DateUtil.formatLongDate(day.dateIso))
                                                if (!day.startTime.isNullOrBlank()) {
                                                    append(" · ${day.startTime}")
                                                    if (!day.endTime.isNullOrBlank()) append("–${day.endTime}")
                                                }
                                            },
                                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                                        )
                                    }
                                    StatusBadge(
                                        text = if (isOpen) "Open" else "Closed",
                                        tone = if (isOpen) BadgeTone.OK else BadgeTone.NEUTRAL,
                                        dot = true,
                                        pulse = isOpen
                                    )
                                }
                                Spacer(Modifier.height(10.dp))
                                AttendanceProgressBar(present = day.presentCount, total = registeredCount)
                                Spacer(Modifier.height(6.dp))
                                Text(
                                    text = "${day.presentCount} of $registeredCount checked in · Tap to open Door Check-In",
                                    style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted)
                                )
                            }
                        }
                    } else if (cachedDays.isNotEmpty()) {
                        items(cachedDays, key = { it.id }) { day ->
                            val isOpen = day.attendanceStatus == "OPEN"
                            val dayPresent = cachedAttendances.count { it.dayId == day.id && it.present }
                            AitbaarCard(onClick = { onOpenDoorCheckIn(eventId) }) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = day.label?.takeIf { it.isNotBlank() }?.let { "Day ${day.dayNumber} · $it" }
                                                ?: "Day ${day.dayNumber}",
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold)
                                        )
                                        Text(
                                            text = DateUtil.formatLongDate(day.dateIso),
                                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                                        )
                                    }
                                    StatusBadge(
                                        text = if (isOpen) "Open" else "Closed",
                                        tone = if (isOpen) BadgeTone.OK else BadgeTone.NEUTRAL,
                                        dot = true,
                                        pulse = isOpen
                                    )
                                }
                                Spacer(Modifier.height(8.dp))
                                Text(
                                    text = "$dayPresent checked in (cached offline)",
                                    style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted)
                                )
                            }
                        }
                    } else {
                        item {
                            EmptyStateCard(
                                title = "Schedule not cached yet",
                                description = "Download this event roster while online to view all schedule days offline.",
                                icon = Icons.Outlined.CalendarMonth,
                                action = {
                                    AitbaarPrimaryButton(
                                        text = "Download Roster",
                                        icon = Icons.Outlined.CloudDownload,
                                        onClick = { vm.downloadEventRoster(eventId) },
                                        enabled = state.isOnline
                                    )
                                }
                            )
                        }
                    }
                }

                EventDetailTab.GUESTS -> {
                    if (cachedGuests.isEmpty()) {
                        item {
                            EmptyStateCard(
                                title = "No offline guest roster yet",
                                description = "Download the confirmed guest list to browse attendees and run instant offline check-in.",
                                icon = Icons.Outlined.Groups,
                                action = {
                                    AitbaarPrimaryButton(
                                        text = if (isSyncing) "Downloading..." else "Download Roster",
                                        icon = Icons.Outlined.CloudDownload,
                                        onClick = { vm.downloadEventRoster(eventId) },
                                        enabled = state.isOnline && !isSyncing
                                    )
                                }
                            )
                        }
                    } else {
                        item {
                            AitbaarTextField(
                                value = guestSearch,
                                onValueChange = { guestSearch = it },
                                label = "Search confirmed guests",
                                placeholder = "Name, email, ticket ID, or org",
                                leadingIcon = Icons.Outlined.Search
                            )
                        }
                        items(filteredGuests, key = { it.participantId }) { guest ->
                            val isPresent = guest.participantId in presentParticipantIds
                            AitbaarCard(contentPadding = PaddingValues(14.dp), onClick = { onOpenDoorCheckIn(eventId) }) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    InitialsAvatar(
                                        name = guest.name,
                                        size = 42.dp,
                                        containerColor = if (isPresent) AitbaarOkSoft else AitbaarBrandSoft,
                                        contentColor = if (isPresent) AitbaarOk else AitbaarBrand
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            guest.name,
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            guest.email,
                                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Spacer(Modifier.height(4.dp))
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                            if (guest.registrationId.isNotBlank()) {
                                                StatusBadge(guest.registrationId, BadgeTone.NEUTRAL)
                                            }
                                            if (guest.ticketName.isNotBlank()) {
                                                Text(
                                                    guest.ticketName,
                                                    style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted),
                                                    maxLines = 1
                                                )
                                            }
                                        }
                                    }
                                    StatusBadge(
                                        text = if (isPresent) "Present" else "Absent",
                                        tone = if (isPresent) BadgeTone.OK else BadgeTone.NEUTRAL,
                                        dot = true
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showQrDialog && attendanceToken.isNotBlank()) {
        val url = AitbaarConfig.attendanceUrl(attendanceToken)
        val qrBitmap = remember(url) { QrGenerator.generate(url, 560) }
        AlertDialog(
            onDismissRequest = { showQrDialog = false },
            containerColor = AitbaarWhite,
            title = { Text(eventName, fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    StatusBadge(
                        text = if (isAttendanceOpen) "Check-in Open" else "Check-in Closed",
                        tone = if (isAttendanceOpen) BadgeTone.OK else BadgeTone.WARN,
                        dot = true,
                        pulse = isAttendanceOpen
                    )
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = AitbaarWhite,
                        modifier = Modifier.border(1.dp, AitbaarLine, RoundedCornerShape(14.dp))
                    ) {
                        Image(
                            bitmap = qrBitmap.asImageBitmap(),
                            contentDescription = "Check-in QR code for $eventName",
                            modifier = Modifier
                                .padding(12.dp)
                                .size(220.dp)
                        )
                    }
                    Text(
                        text = url,
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = AitbaarMuted,
                            fontFamily = FontFamily.Monospace
                        ),
                        textAlign = TextAlign.Center
                    )
                }
            },
            confirmButton = {
                AitbaarPrimaryButton(
                    text = "Share Link",
                    icon = Icons.Outlined.Share,
                    onClick = { shareUrl("Check-in link", url) }
                )
            },
            dismissButton = {
                TextButton(onClick = { showQrDialog = false }) { Text("Close") }
            }
        )
    }
}

@Composable
private fun StudioLinkRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        color = AitbaarWhite,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(AitbaarBrandSoft),
                contentAlignment = Alignment.Center
            ) {
                Icon(icon, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(20.dp))
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold, color = AitbaarInk))
                Text(subtitle, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Icon(Icons.Outlined.OpenInNew, contentDescription = null, tint = AitbaarMuted, modifier = Modifier.size(18.dp))
        }
    }
}

private fun formatDetailTime(millis: Long): String {
    val sdf = SimpleDateFormat("MMM d, HH:mm", Locale.US)
    return sdf.format(Date(millis))
}
