package com.example.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.data.local.EventEntity
import com.example.domain.*
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

private data class PipelineStep(val icon: ImageVector, val title: String, val text: String)

private val PIPELINE_STEPS = listOf(
    PipelineStep(Icons.Outlined.PersonAddAlt, "Registered", "Guests register on your event page, or you import a CSV."),
    PipelineStep(Icons.Outlined.QrCode2, "Attended", "Check in with a unique link or scannable QR code."),
    PipelineStep(Icons.Outlined.FactCheck, "Eligible", "Rules confirm both registration and real attendance."),
    PipelineStep(Icons.Outlined.WorkspacePremium, "Certificate", "Attendees generate their own verified PDF."),
    PipelineStep(Icons.Outlined.Verified, "Verified", "Anyone can confirm authenticity instantly.")
)

@Composable
fun HomeScreen(
    state: MainUiState,
    onOpenEvent: (String) -> Unit,
    onNavigateCheckIn: () -> Unit,
    onNavigateCertificates: () -> Unit,
    onNavigateVerify: () -> Unit,
    onNavigateWorkspace: () -> Unit
) {
    val publicEvents = state.snapshot.events.filter {
        EventStatus.valueOf(it.status) in EventWorkflow.PUBLIC_STATUSES
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        // Brand & Hero Card
        item {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text(
                    text = "AITBAAR BY ZEPPELIN LABS",
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = AitbaarBrand,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.2.sp
                    )
                )
                Text(
                    text = "Participation you can trust.",
                    style = MaterialTheme.typography.displaySmall.copy(
                        color = AitbaarInk,
                        fontWeight = FontWeight.SemiBold
                    )
                )
                Text(
                    text = "Take or import registrations, record who actually showed up, and let attendees generate verifiable certificates.",
                    style = MaterialTheme.typography.bodyLarge.copy(color = AitbaarMuted)
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(176.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .border(1.dp, AitbaarLine, RoundedCornerShape(12.dp))
                        .background(AitbaarSurface)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.img_hero_banner),
                        contentDescription = "Verified certificate and QR illustration",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    AitbaarPrimaryButton(
                        text = if (state.activeUser != null) "Workspace" else "Organizer Sign In",
                        onClick = onNavigateWorkspace,
                        icon = Icons.AutoMirrored.Filled.ArrowForward,
                        modifier = Modifier.weight(1f)
                    )
                    AitbaarSecondaryButton(
                        text = "Verify ID",
                        onClick = onNavigateVerify,
                        icon = Icons.Outlined.QrCodeScanner,
                        modifier = Modifier.weight(1f)
                    )
                }
                NoticeBanner(
                    text = "Offline Android workspace — all events, attendance, QR codes, and certificate PDFs persist locally on this device.",
                    tone = BadgeTone.BRAND,
                    icon = Icons.Outlined.OfflinePin
                )
            }
        }

        // Quick Actions
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                AitbaarCard(
                    onClick = onNavigateCheckIn,
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(14.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .background(AitbaarBrandSoft, RoundedCornerShape(8.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Outlined.QrCode2, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(20.dp))
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("Check In", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                    Text("Mark attendance", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                }
                AitbaarCard(
                    onClick = onNavigateCertificates,
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(14.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .background(AitbaarBrandSoft, RoundedCornerShape(8.dp)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Outlined.WorkspacePremium, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(20.dp))
                    }
                    Spacer(Modifier.height(10.dp))
                    Text("Certificates", style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold))
                    Text("Download PDF", style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                }
            }
        }

        // Public Events
        item {
            SectionHeader(
                eyebrow = "Public Events",
                title = "Open & upcoming events",
                description = "Tap an event to view schedule, register, or check certificate availability."
            )
        }

        if (publicEvents.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No public events yet",
                    description = "Sign in to the organizer workspace to create and publish an event.",
                    icon = Icons.Outlined.Event
                )
            }
        } else {
            items(publicEvents, key = { it.id }) { event ->
                PublicEventSummaryCard(
                    event = event,
                    state = state,
                    onClick = { onOpenEvent(event.id) }
                )
            }
        }

        // 5-Step Pipeline Card
        item {
            Spacer(Modifier.height(4.dp))
            AitbaarCard(
                containerColor = AitbaarSurface,
                contentPadding = PaddingValues(18.dp)
            ) {
                Text(
                    text = "From registration to verified certificate",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold)
                )
                Spacer(Modifier.height(12.dp))
                PIPELINE_STEPS.forEachIndexed { index, step ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.Top
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .background(AitbaarBrandSoft, RoundedCornerShape(8.dp))
                                .border(1.dp, AitbaarBrand.copy(alpha = 0.2f), RoundedCornerShape(8.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(step.icon, contentDescription = null, tint = AitbaarBrand, modifier = Modifier.size(18.dp))
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${index + 1}. ${step.title}",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold)
                            )
                            Text(
                                text = step.text,
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
        }
    }
}

@Composable
fun PublicEventSummaryCard(
    event: EventEntity,
    state: MainUiState,
    onClick: () -> Unit
) {
    val days = state.snapshot.daysFor(event.id)
    val startIso = days.firstOrNull()?.dateIso ?: event.dateIso
    val endIso = days.lastOrNull()?.dateIso ?: event.dateIso
    val phase = EventWorkflow.publicEventPhase(
        startIso, endIso, EventStatus.valueOf(event.status), AttendanceState.valueOf(event.attendanceStatus)
    )
    val tone = when (phase) {
        PublicEventPhase.CHECKIN_OPEN -> BadgeTone.OK
        PublicEventPhase.TODAY, PublicEventPhase.UPCOMING -> BadgeTone.BRAND
        else -> BadgeTone.NEUTRAL
    }
    val profile = state.snapshot.profileByUser(event.createdById)
    val going = state.snapshot.goingCount(event.id)

    AitbaarCard(onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = event.name,
                    style = MaterialTheme.typography.titleMedium.copy(
                        color = AitbaarBrand,
                        fontWeight = FontWeight.SemiBold
                    )
                )
                if (profile != null) {
                    Text(
                        text = "Hosted by ${profile.displayName}",
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                    )
                }
            }
            Spacer(Modifier.width(8.dp))
            StatusBadge(text = phase.label, tone = tone)
        }
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Icon(Icons.Outlined.CalendarToday, contentDescription = null, tint = AitbaarMuted, modifier = Modifier.size(14.dp))
                Text(
                    text = if (days.size > 1) "${DateUtil.scheduleRangeText(startIso, endIso)} · ${days.size}d"
                    else DateUtil.formatLongDate(event.dateIso),
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
            }
            if (!event.location.isNullOrBlank()) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(Icons.Outlined.LocationOn, contentDescription = null, tint = AitbaarMuted, modifier = Modifier.size(14.dp))
                    Text(event.location, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            StatusBadge(
                text = if (event.registrationCapacity != null) "$going / ${event.registrationCapacity} going" else "$going going",
                tone = BadgeTone.NEUTRAL
            )
            if (event.certificateEnabled || event.completionEnabled) {
                StatusBadge(text = "Verified Certificate", tone = BadgeTone.OK)
            }
        }
    }
}
