package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.repository.VerifiedCertificateInfo
import com.example.domain.CertificateStatus
import com.example.domain.CertificateType
import com.example.domain.DateUtil
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*

@Composable
fun VerifyScreen(
    prefillId: String?,
    state: MainUiState,
    vm: AitbaarViewModel
) {
    var query by remember(prefillId) { mutableStateOf(prefillId ?: "") }
    var searched by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<VerifiedCertificateInfo?>(null) }

    LaunchedEffect(prefillId) {
        if (!prefillId.isNullOrBlank()) {
            searched = true
            vm.verifyCertificate(prefillId) { result = it }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        SectionHeader(
            eyebrow = "Public Verification",
            title = "Verify a certificate",
            description = "Enter the certificate ID printed on the certificate. Only public fields are shown — emails and phones stay private."
        )

        AitbaarCard {
            AitbaarTextField(
                value = query,
                onValueChange = { query = it.uppercase(); searched = false },
                label = "Certificate ID",
                placeholder = "CERT-HKD-2026-000001",
                supportingText = "Format: CERT-CODE-YYYY-000001",
                leadingIcon = Icons.Outlined.QrCodeScanner
            )
            Spacer(Modifier.height(10.dp))
            if (state.snapshot.certificates.isNotEmpty()) {
                Text("Issued certificates:", style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
                Spacer(Modifier.height(6.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    state.snapshot.certificates.take(5).forEach { cert ->
                        AssistChip(
                            onClick = {
                                query = cert.certificateId
                                searched = true
                                vm.verifyCertificate(cert.certificateId) { result = it }
                            },
                            label = { Text(cert.certificateId, fontFamily = FontFamily.Monospace) },
                            modifier = Modifier.heightIn(min = 48.dp)
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
            }
            AitbaarPrimaryButton(
                text = "Verify Certificate",
                onClick = {
                    searched = true
                    vm.verifyCertificate(query) { result = it }
                },
                icon = Icons.Outlined.Verified,
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (searched) {
            val info = result
            if (info == null) {
                AitbaarCard(borderColor = AitbaarBadBorder, containerColor = AitbaarBadSoft) {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.ErrorOutline, contentDescription = null, tint = AitbaarBad, modifier = Modifier.size(28.dp))
                        Column {
                            Text("Certificate not found", style = MaterialTheme.typography.titleLarge.copy(color = AitbaarBad))
                            Text(
                                "Check the ID and try again. Only validly formatted issued certificates appear here.",
                                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad)
                            )
                        }
                    }
                }
            } else {
                val revoked = info.status == CertificateStatus.REVOKED
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.5.dp, if (revoked) AitbaarBadBorder else AitbaarOkBorder, RoundedCornerShape(12.dp)),
                    shape = RoundedCornerShape(12.dp),
                    color = AitbaarWhite
                ) {
                    Column {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(if (revoked) AitbaarBadSoft else AitbaarOkSoft)
                                .padding(horizontal = 20.dp, vertical = 18.dp)
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = if (revoked) Icons.Outlined.Block else Icons.Outlined.Verified,
                                    contentDescription = null,
                                    tint = if (revoked) AitbaarBad else AitbaarOk,
                                    modifier = Modifier.size(32.dp)
                                )
                                Column {
                                    Text(
                                        text = if (revoked) "Certificate Revoked" else "Certificate Verified",
                                        style = MaterialTheme.typography.headlineSmall.copy(
                                            color = if (revoked) AitbaarBad else AitbaarOk,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                    )
                                    if (revoked) {
                                        Text(
                                            "This certificate is no longer valid.",
                                            style = MaterialTheme.typography.bodySmall.copy(color = AitbaarBad)
                                        )
                                    }
                                }
                            }
                        }
                        Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 12.dp)) {
                            VerifyRow("Participant", info.participantName)
                            VerifyRow("Event", info.eventName)
                            VerifyRow("Certificate Type", info.certificateType.label)
                            if (info.certificateType == CertificateType.COMPLETION && info.daysAttended != null) {
                                VerifyRow("Attended", "${info.daysAttended} of ${info.totalDays} days")
                            }
                            if (info.certificateType == CertificateType.PARTICIPATION && info.dayNumber != null && info.totalDays > 1) {
                                VerifyRow(
                                    "Day",
                                    listOfNotNull("Day ${info.dayNumber} of ${info.totalDays}", info.dayLabel, info.dayDateIso?.let { DateUtil.formatLongDate(it) }).joinToString(" · ")
                                )
                            }
                            VerifyRow("Issued", DateUtil.formatDateFromMillis(info.issuedAt))
                            VerifyRow("Certificate ID", info.certificateId, mono = true, showDivider = false)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun VerifyRow(label: String, value: String, mono: Boolean = false, showDivider: Boolean = true) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Column(modifier = Modifier.padding(vertical = 10.dp)) {
            Text(label.uppercase(), style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted))
            Spacer(Modifier.height(2.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleMedium.copy(
                    color = AitbaarInk,
                    fontFamily = if (mono) FontFamily.Monospace else null
                )
            )
        }
        if (showDivider) HorizontalDivider(color = AitbaarLine)
    }
}
