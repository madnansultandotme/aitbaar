package com.example.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.local.CertificateEntity
import com.example.data.local.RegistrationEntity
import com.example.domain.*
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun CertificatePortalScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onVerifyId: (String) -> Unit
) {
    val context = LocalContext.current
    val participant = state.activeParticipant
    var previewCert by remember { mutableStateOf<CertificateEntity?>(null) }
    var previewBitmap by remember { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(previewCert) {
        previewBitmap = previewCert?.let { vm.renderCertPreview(context, it) }
    }

    if (participant == null) {
        var emailInput by remember { mutableStateOf(state.pendingOtpEmail ?: "") }
        var otpInput by remember { mutableStateOf("") }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(AitbaarWhite)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            SectionHeader(
                eyebrow = "Certificate Portal",
                title = "Get your certificate",
                description = "Verify your email with a one-time code to access the events you attended."
            )

            AitbaarCard {
                AitbaarTextField(
                    value = emailInput,
                    onValueChange = { emailInput = it },
                    label = "Email address",
                    placeholder = "ali.khan@example.com",
                    leadingIcon = Icons.Outlined.Email
                )
                Spacer(Modifier.height(12.dp))
                if (state.pendingOtpCode == null) {
                    AitbaarPrimaryButton(
                        text = "Send Verification Code",
                        onClick = { vm.requestParticipantOtp(emailInput) },
                        modifier = Modifier.fillMaxWidth()
                    )
                } else {
                    NoticeBanner(
                        text = "Offline demo OTP for ${state.pendingOtpEmail}: ${state.pendingOtpCode}",
                        tone = BadgeTone.BRAND,
                        icon = Icons.Outlined.Key
                    )
                    Spacer(Modifier.height(10.dp))
                    AitbaarTextField(
                        value = otpInput,
                        onValueChange = { otpInput = it },
                        label = "6-digit code",
                        placeholder = state.pendingOtpCode
                    )
                    Spacer(Modifier.height(10.dp))
                    AitbaarPrimaryButton(
                        text = "Verify & Continue",
                        onClick = { vm.verifyParticipantOtp(otpInput) },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Quick demo access", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarMuted))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    AssistChip(
                        onClick = { vm.quickVerifyParticipant("ali.khan@example.com") },
                        label = { Text("Ali Khan (eligible)") },
                        leadingIcon = { Icon(Icons.Outlined.Person, contentDescription = null, modifier = Modifier.size(16.dp)) },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                    AssistChip(
                        onClick = { vm.quickVerifyParticipant("sara.ahmed@example.com") },
                        label = { Text("Sara Ahmed (2/3 days)") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                    AssistChip(
                        onClick = { vm.quickVerifyParticipant("adnan@example.com") },
                        label = { Text("Adnan (not attended)") },
                        modifier = Modifier.heightIn(min = 48.dp)
                    )
                }
            }
        }
        return
    }

    val myRegs = state.snapshot.registrations.filter { it.participantId == participant.id }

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
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Your certificates", style = MaterialTheme.typography.headlineMedium)
                    Text(
                        "${participant.name} · ${participant.email}",
                        style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                    )
                }
                TextButton(onClick = { vm.signOutParticipant() }) { Text("Sign out") }
            }
        }

        if (myRegs.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No events found",
                    description = "You have no current registrations for ${participant.email}.",
                    icon = Icons.Outlined.WorkspacePremium
                )
            }
        } else {
            items(myRegs, key = { it.id }) { reg ->
                ParticipantEventCertCard(
                    reg = reg,
                    state = state,
                    vm = vm,
                    onPreview = { previewCert = it },
                    onSharePdf = { vm.shareCertificatePdf(context, it) },
                    onVerify = onVerifyId
                )
            }
        }
    }

    previewCert?.let { cert ->
        AlertDialog(
            onDismissRequest = { previewCert = null },
            containerColor = AitbaarWhite,
            title = { Text(cert.certificateId, style = MaterialTheme.typography.titleMedium) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    val bmp = previewBitmap
                    if (bmp != null) {
                        Image(
                            bitmap = bmp.asImageBitmap(),
                            contentDescription = "Rendered certificate preview",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(1600f / 1131f)
                                .clip(RoundedCornerShape(8.dp))
                                .border(1.dp, AitbaarLine, RoundedCornerShape(8.dp))
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(180.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator(color = AitbaarBrand)
                        }
                    }
                    StatusBadge(
                        text = if (cert.status == "REVOKED") "Revoked" else "Verified · Ready to share",
                        tone = if (cert.status == "REVOKED") BadgeTone.BAD else BadgeTone.OK
                    )
                }
            },
            confirmButton = {
                AitbaarPrimaryButton("Share PDF", icon = Icons.Outlined.Share, onClick = {
                    vm.shareCertificatePdf(context, cert)
                })
            },
            dismissButton = {
                TextButton(onClick = { previewCert = null }) { Text("Close") }
            }
        )
    }
}

@Composable
private fun ParticipantEventCertCard(
    reg: RegistrationEntity,
    state: MainUiState,
    vm: AitbaarViewModel,
    onPreview: (CertificateEntity) -> Unit,
    onSharePdf: (CertificateEntity) -> Unit,
    onVerify: (String) -> Unit
) {
    val event = state.snapshot.events.find { it.id == reg.eventId } ?: return
    val days = state.snapshot.daysFor(event.id)
    val attendedIds = state.snapshot.attendancesFor(event.id)
        .filter { it.participantId == reg.participantId }
        .map { it.dayId }
        .toSet()
    val myCerts = state.snapshot.certsFor(event.id).filter { it.participantId == reg.participantId }
    val multi = days.size > 1
    val canCancel = RegistrationRules.canGuestCancel(
        event.allowGuestCancel, RegistrationStatus.valueOf(reg.status), attendedIds.isNotEmpty()
    )

    AitbaarCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(event.name, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold))
                Text(
                    text = if (multi) "${DateUtil.scheduleRangeText(days.first().dateIso, days.last().dateIso)} · ${attendedIds.size}/${days.size} days attended"
                    else DateUtil.formatLongDate(event.dateIso),
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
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

        Spacer(Modifier.height(12.dp))

        if (reg.status != "GOING") {
            NoticeBanner("Only confirmed (Going) guests can earn certificates.", BadgeTone.WARN)
        } else {
            // Day / Participation certificates
            if (event.certificateEnabled && event.certificateTemplateId != null) {
                days.forEach { day ->
                    val attended = day.id in attendedIds
                    val existing = myCerts.find { it.certificateType == "PARTICIPATION" && it.scope == day.id }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = if (multi) "Day ${day.dayNumber}${day.label?.let { " · $it" } ?: ""}" else "Participation Certificate",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium)
                            )
                            Text(
                                text = existing?.certificateId ?: if (attended) "Eligible to generate" else "Attendance not recorded",
                                style = MaterialTheme.typography.bodySmall.copy(
                                    color = if (existing?.status == "REVOKED") AitbaarBad else if (attended) AitbaarOk else AitbaarMuted
                                )
                            )
                        }
                        if (existing != null) {
                            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                IconButton(onClick = { onPreview(existing) }) {
                                    Icon(Icons.Outlined.Visibility, contentDescription = "Preview certificate", tint = AitbaarBrand)
                                }
                                IconButton(onClick = { onSharePdf(existing) }) {
                                    Icon(Icons.Outlined.PictureAsPdf, contentDescription = "Share PDF", tint = AitbaarBrand)
                                }
                                IconButton(onClick = { onVerify(existing.certificateId) }) {
                                    Icon(Icons.Outlined.Verified, contentDescription = "Verify", tint = AitbaarOk)
                                }
                            }
                        } else if (attended) {
                            AitbaarPrimaryButton("Generate", onClick = {
                                vm.generateCertificate(event.id, CertificateType.PARTICIPATION, day.id) {
                                    onPreview(it)
                                }
                            })
                        }
                    }
                }
            }

            // Completion certificate (multi-day)
            if (multi && event.completionEnabled && event.completionTemplateId != null) {
                HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = AitbaarLine)
                val progress = CertificateRules.completionProgress(
                    attended = attendedIds.size,
                    totalDays = days.size,
                    minDays = event.completionMinDays,
                    eventCompleted = event.status == "COMPLETED"
                )
                val existing = myCerts.find { it.certificateType == "COMPLETION" }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Completion Certificate", style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold))
                        Text(
                            text = existing?.certificateId ?: when {
                                progress.available -> "Eligible (${progress.attended}/${progress.total} days)"
                                progress.waitingForEventCompletion -> "Unlocks when event completes (${progress.attended}/${progress.total})"
                                else -> "Need ${progress.missing} more day(s)"
                            },
                            style = MaterialTheme.typography.bodySmall.copy(color = if (progress.available) AitbaarOk else AitbaarMuted)
                        )
                    }
                    if (existing != null) {
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            IconButton(onClick = { onPreview(existing) }) {
                                Icon(Icons.Outlined.Visibility, contentDescription = "Preview", tint = AitbaarBrand)
                            }
                            IconButton(onClick = { onSharePdf(existing) }) {
                                Icon(Icons.Outlined.PictureAsPdf, contentDescription = "Share PDF", tint = AitbaarBrand)
                            }
                        }
                    } else if (progress.available) {
                        AitbaarPrimaryButton("Generate", onClick = {
                            vm.generateCertificate(event.id, CertificateType.COMPLETION, null) {
                                onPreview(it)
                            }
                        })
                    }
                }
            }

            if (!event.certificateEnabled && !event.completionEnabled) {
                NoticeBanner("Certificates are not yet enabled for this event.")
            }
        }

        if (canCancel) {
            Spacer(Modifier.height(8.dp))
            TextButton(onClick = { vm.cancelOwnRegistration(event.id) }) {
                Text("Cancel my registration", color = AitbaarBad)
            }
        }
    }
}
