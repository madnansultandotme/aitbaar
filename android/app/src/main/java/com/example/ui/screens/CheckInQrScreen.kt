package com.example.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.util.QrGenerator

@Composable
fun CheckInQrScreen(
    eventId: String,
    dayId: String?,
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit
) {
    val event = state.snapshot.events.find { it.id == eventId } ?: return
    val days = state.snapshot.daysFor(eventId)
    val selectedDay = dayId?.let { id -> days.find { it.id == id } } ?: days.firstOrNull { it.attendanceStatus == "OPEN" } ?: days.firstOrNull()
    val token = if (event.checkInMode == "DAY_LINKS" && selectedDay?.attendanceToken != null) {
        selectedDay.attendanceToken
    } else event.attendanceToken
    val isOpen = selectedDay?.attendanceStatus == "OPEN"
    val going = state.snapshot.goingCount(eventId)
    val checkedIn = selectedDay?.let { d -> state.snapshot.attendancesFor(eventId).count { it.dayId == d.id } } ?: state.snapshot.presentParticipantCount(eventId)
    val checkInUrl = "https://aitbaar.app/attendance/$token"

    val qrBitmap = remember(checkInUrl) { QrGenerator.generate(checkInUrl, 640) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text("Back")
            }
            StatusBadge(if (isOpen) "Check-in open" else "Check-in closed", if (isOpen) BadgeTone.OK else BadgeTone.NEUTRAL)
        }

        Text("Scan to check in", style = MaterialTheme.typography.displaySmall.copy(color = AitbaarInk))
        Text(
            text = "${event.name}${if (days.size > 1 && selectedDay != null) " · Day ${selectedDay.dayNumber}" else ""}",
            style = MaterialTheme.typography.titleMedium.copy(color = AitbaarMuted),
            textAlign = TextAlign.Center
        )

        Surface(
            modifier = Modifier
                .size(280.dp)
                .alpha(if (isOpen) 1f else 0.35f)
                .border(1.dp, AitbaarLine, RoundedCornerShape(16.dp)),
            shape = RoundedCornerShape(16.dp),
            color = AitbaarWhite
        ) {
            Image(
                bitmap = qrBitmap.asImageBitmap(),
                contentDescription = "QR code to check in to ${event.name}",
                modifier = Modifier
                    .fillMaxSize()
                    .padding(16.dp)
            )
        }

        Text("Token: $token", style = MaterialTheme.typography.titleMedium.copy(fontFamily = FontFamily.Monospace, color = AitbaarBrand))
        Text(checkInUrl, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted), textAlign = TextAlign.Center)

        if (selectedDay != null) {
            if (isOpen) {
                AitbaarDangerButton("Close Check-in", onClick = { vm.toggleDayAttendance(eventId, selectedDay.id, false) })
            } else {
                AitbaarPrimaryButton("Open Check-in", onClick = { vm.toggleDayAttendance(eventId, selectedDay.id, true) })
            }
        }

        Spacer(Modifier.height(6.dp))
        Text(
            text = "$checkedIn of $going",
            style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold, color = AitbaarInk)
        )
        Text("checked in", style = MaterialTheme.typography.bodyMedium.copy(color = AitbaarMuted))
    }
}
