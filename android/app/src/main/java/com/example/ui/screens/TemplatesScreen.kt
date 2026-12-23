package com.example.ui.screens

import android.graphics.Bitmap
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.local.CertificateTemplateEntity
import com.example.domain.TemplateConfig
import com.example.ui.AitbaarViewModel
import com.example.ui.MainUiState
import com.example.ui.components.*
import com.example.ui.theme.*
import com.example.util.CertificateRenderer
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun TemplatesScreen(
    state: MainUiState,
    vm: AitbaarViewModel,
    onBack: () -> Unit
) {
    var editingTemplate by remember { mutableStateOf<CertificateTemplateEntity?>(null) }
    var creatingNew by remember { mutableStateOf(false) }

    if (creatingNew || editingTemplate != null) {
        TemplateEditorScreen(
            existing = editingTemplate,
            vm = vm,
            onDone = {
                creatingNew = false
                editingTemplate = null
            }
        )
        return
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            TextButton(onClick = onBack, contentPadding = PaddingValues(horizontal = 4.dp)) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(4.dp))
                Text("Workspace")
            }
            SectionHeader(
                title = "Certificate templates",
                description = "Reusable backgrounds with positioned fields and embedded QR verification.",
                trailing = {
                    AitbaarPrimaryButton("New", icon = Icons.Outlined.Add, onClick = { creatingNew = true })
                }
            )
        }

        items(state.snapshot.templates, key = { it.id }) { tpl ->
            AitbaarCard(onClick = { editingTemplate = tpl }) {
                val resId = if (tpl.backgroundPreset == "modern") R.drawable.img_cert_modern else R.drawable.img_cert_classic
                Image(
                    painter = painterResource(id = resId),
                    contentDescription = tpl.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(1600f / 1131f)
                        .clip(RoundedCornerShape(8.dp))
                        .border(1.dp, AitbaarLine, RoundedCornerShape(8.dp))
                )
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(tpl.name, style = MaterialTheme.typography.titleMedium.copy(color = AitbaarBrand, fontWeight = FontWeight.SemiBold))
                        if (!tpl.description.isNullOrBlank()) {
                            Text(tpl.description, style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted))
                        }
                    }
                    StatusBadge("${tpl.width}×${tpl.height}", BadgeTone.NEUTRAL)
                }
            }
        }
    }
}

@Composable
private fun TemplateEditorScreen(
    existing: CertificateTemplateEntity?,
    vm: AitbaarViewModel,
    onDone: () -> Unit
) {
    val context = LocalContext.current
    val initialConfig = remember(existing) {
        if (existing != null) TemplateConfig.fromJson(existing.configJson) else TemplateConfig.defaultClassic()
    }
    var name by remember(existing) { mutableStateOf(existing?.name ?: "") }
    var description by remember(existing) { mutableStateOf(existing?.description.orEmpty()) }
    var preset by remember(existing) { mutableStateOf(existing?.backgroundPreset ?: "classic") }
    var customUri by remember(existing) { mutableStateOf(existing?.imageUri) }
    var previewNameIdx by remember { mutableIntStateOf(0) }

    val nameField = initialConfig.fields.firstOrNull { it.type == "participantName" } ?: initialConfig.fields.first()
    var nameFont by remember(existing) { mutableStateOf(nameField.fontFamily) }
    var nameY by remember(existing) { mutableFloatStateOf(nameField.yFraction) }
    var nameSize by remember(existing) { mutableFloatStateOf(nameField.fontSizeSp) }
    var nameColor by remember(existing) { mutableStateOf(nameField.colorHex) }
    var nameAlign by remember(existing) { mutableStateOf(nameField.align) }
    var qrEnabled by remember(existing) { mutableStateOf(initialConfig.qr.enabled) }

    val currentConfig = remember(initialConfig, nameFont, nameY, nameSize, nameColor, nameAlign, qrEnabled) {
        initialConfig.copy(
            fields = initialConfig.fields.map { f ->
                if (f.type == "participantName") {
                    f.copy(fontFamily = nameFont, yFraction = nameY, fontSizeSp = nameSize, colorHex = nameColor, align = nameAlign)
                } else f
            },
            qr = initialConfig.qr.copy(enabled = qrEnabled)
        )
    }

    val photoPicker = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri: Uri? ->
        if (uri != null) {
            preset = "custom_uri"
            customUri = uri.toString()
        }
    }

    var previewBitmap by remember { mutableStateOf<Bitmap?>(null) }
    LaunchedEffect(preset, customUri, currentConfig, previewNameIdx) {
        previewBitmap = withContext(Dispatchers.IO) {
            val tempTpl = CertificateTemplateEntity(
                id = existing?.id ?: "preview",
                name = name,
                backgroundPreset = preset,
                imageUri = customUri,
                configJson = currentConfig.toJson(),
                createdById = ""
            )
            CertificateRenderer.renderBitmap(
                context = context,
                template = tempTpl,
                config = currentConfig,
                participantName = TemplateConfig.PREVIEW_NAMES[previewNameIdx],
                eventName = "Hack Day 2026",
                eventDate = "October 24, 2026",
                certificateId = "CERT-HKD-2026-000001",
                organization = "Zeppelin Labs",
                dayLabel = "Day 1 of 3 · Workshops",
                attendanceSummary = "Attended 3 of 3 days"
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarWhite)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        TextButton(onClick = onDone, contentPadding = PaddingValues(horizontal = 4.dp)) {
            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(4.dp))
            Text("All templates")
        }
        Text(if (existing == null) "New template" else "Edit template", style = MaterialTheme.typography.headlineSmall)

        // Live preview
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1600f / 1131f)
                .clip(RoundedCornerShape(10.dp))
                .border(1.dp, AitbaarLine, RoundedCornerShape(10.dp))
                .background(AitbaarSurface),
            contentAlignment = Alignment.Center
        ) {
            val bmp = previewBitmap
            if (bmp != null) {
                Image(bitmap = bmp.asImageBitmap(), contentDescription = "Live certificate preview", contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
            } else {
                CircularProgressIndicator(color = AitbaarBrand)
            }
        }

        // Preview name selector
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            TemplateConfig.PREVIEW_NAMES.forEachIndexed { idx, pName ->
                FilterChip(
                    selected = previewNameIdx == idx,
                    onClick = { previewNameIdx = idx },
                    label = { Text(pName.substringBefore(" ")) },
                    modifier = Modifier.heightIn(min = 48.dp)
                )
            }
        }

        AitbaarCard {
            AitbaarTextField(name, { name = it }, "Template name", placeholder = "Annual Summit Certificate")
            Spacer(Modifier.height(10.dp))
            AitbaarTextField(description, { description = it }, "Description (optional)")
            Spacer(Modifier.height(12.dp))
            Text("Background", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarMuted))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(selected = preset == "classic", onClick = { preset = "classic" }, label = { Text("Classic Gold") }, modifier = Modifier.heightIn(min = 48.dp))
                FilterChip(selected = preset == "modern", onClick = { preset = "modern" }, label = { Text("Modern Stripe") }, modifier = Modifier.heightIn(min = 48.dp))
                AssistChip(
                    onClick = {
                        photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                    },
                    label = { Text("Pick Photo") },
                    leadingIcon = { Icon(Icons.Outlined.Image, contentDescription = null, modifier = Modifier.size(16.dp)) },
                    modifier = Modifier.heightIn(min = 48.dp)
                )
            }
            Spacer(Modifier.height(12.dp))
            Text("Font family", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarMuted))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TemplateConfig.FONT_FAMILIES.forEach { fam ->
                    FilterChip(selected = nameFont == fam, onClick = { nameFont = fam }, label = { Text(fam) }, modifier = Modifier.heightIn(min = 48.dp))
                }
            }
            Spacer(Modifier.height(10.dp))
            Text("Name vertical position (${(nameY * 100).toInt()}%)", style = MaterialTheme.typography.labelMedium)
            Slider(
                value = nameY,
                onValueChange = { nameY = it },
                valueRange = 0.25f..0.72f,
                colors = SliderDefaults.colors(thumbColor = AitbaarBrand, activeTrackColor = AitbaarBrand)
            )
            Text("Name font size (${nameSize.toInt()}pt)", style = MaterialTheme.typography.labelMedium)
            Slider(
                value = nameSize,
                onValueChange = { nameSize = it },
                valueRange = 22f..64f,
                colors = SliderDefaults.colors(thumbColor = AitbaarBrand, activeTrackColor = AitbaarBrand)
            )
            Text("Alignment & color", style = MaterialTheme.typography.labelMedium.copy(color = AitbaarMuted))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                listOf("left" to "Left", "center" to "Center", "right" to "Right").forEach { (k, lbl) ->
                    FilterChip(selected = nameAlign == k, onClick = { nameAlign = k }, label = { Text(lbl) }, modifier = Modifier.heightIn(min = 48.dp))
                }
                listOf("#111827", "#14463C", "#8A5A00").forEach { hex ->
                    val active = nameColor.equals(hex, ignoreCase = true)
                    Surface(
                        onClick = { nameColor = hex },
                        modifier = Modifier.minimumInteractiveComponentSize(),
                        shape = RoundedCornerShape(6.dp),
                        color = Color(android.graphics.Color.parseColor(hex)),
                        border = androidx.compose.foundation.BorderStroke(if (active) 3.dp else 1.dp, if (active) AitbaarBrand else AitbaarLine)
                    ) { Box(Modifier.size(28.dp)) }
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                Text("Embed verification QR code", style = MaterialTheme.typography.bodyMedium)
                Switch(checked = qrEnabled, onCheckedChange = { qrEnabled = it }, colors = SwitchDefaults.colors(checkedTrackColor = AitbaarBrand))
            }
        }

        AitbaarPrimaryButton(
            text = "Save Template",
            icon = Icons.Outlined.Save,
            onClick = { vm.saveTemplate(existing?.id, name, description, preset, customUri, currentConfig, onDone) },
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(16.dp))
    }
}
