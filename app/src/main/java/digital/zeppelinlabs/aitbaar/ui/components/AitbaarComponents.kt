package digital.zeppelinlabs.aitbaar.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.OpenInNew
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import digital.zeppelinlabs.aitbaar.R
import digital.zeppelinlabs.aitbaar.ui.theme.*

enum class BadgeTone { NEUTRAL, OK, WARN, BAD, BRAND }

@Composable
fun AitbaarBrandLogo(
    modifier: Modifier = Modifier,
    showSubtitle: Boolean = true,
    iconSize: Dp = 32.dp,
    lightText: Boolean = false
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        AsyncImage(
            model = R.drawable.app_icon_aitbaar,
            contentDescription = "Aitbaar logo",
            contentScale = ContentScale.Crop,
            placeholder = if (LocalInspectionMode.current) painterResource(R.drawable.app_icon_aitbaar) else null,
            error = painterResource(R.drawable.app_icon_aitbaar),
            modifier = Modifier
                .size(iconSize)
                .clip(RoundedCornerShape(9.dp))
                .border(
                    1.dp,
                    if (lightText) AitbaarWhite.copy(alpha = 0.25f) else AitbaarBrand.copy(alpha = 0.2f),
                    RoundedCornerShape(9.dp)
                )
        )
        Column(verticalArrangement = Arrangement.Center) {
            Text(
                text = "AITBAAR",
                style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 2.6.sp,
                    color = if (lightText) AitbaarWhite else AitbaarBrand
                ),
                maxLines = 1
            )
            if (showSubtitle) {
                Text(
                    text = "by Zeppelin Labs",
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = if (lightText) AitbaarWhite.copy(alpha = 0.78f) else AitbaarMuted,
                        fontSize = 10.sp
                    ),
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun AitbaarCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    containerColor: Color = AitbaarWhite,
    borderColor: Color = AitbaarLine.copy(alpha = 0.85f),
    shadowElevation: Dp = 1.dp,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(14.dp)
    if (onClick != null) {
        Surface(
            onClick = onClick,
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            color = containerColor,
            shadowElevation = shadowElevation,
            border = BorderStroke(1.dp, borderColor)
        ) {
            Column(modifier = Modifier.padding(contentPadding), content = content)
        }
    } else {
        Surface(
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            color = containerColor,
            shadowElevation = shadowElevation,
            border = BorderStroke(1.dp, borderColor)
        ) {
            Column(modifier = Modifier.padding(contentPadding), content = content)
        }
    }
}

@Composable
fun StatusBadge(
    text: String,
    tone: BadgeTone = BadgeTone.NEUTRAL,
    dot: Boolean = false,
    pulse: Boolean = false,
    modifier: Modifier = Modifier
) {
    val (bg, fg, border) = when (tone) {
        BadgeTone.NEUTRAL -> Triple(AitbaarSurface, AitbaarMuted, AitbaarLine)
        BadgeTone.OK -> Triple(AitbaarOkSoft, AitbaarOk, AitbaarOkBorder)
        BadgeTone.WARN -> Triple(AitbaarWarnSoft, AitbaarWarn, AitbaarWarnBorder)
        BadgeTone.BAD -> Triple(AitbaarBadSoft, AitbaarBad, AitbaarBadBorder)
        BadgeTone.BRAND -> Triple(AitbaarBrandSoft, AitbaarBrand, AitbaarBrandBorder)
    }
    Row(
        modifier = modifier
            .background(bg, RoundedCornerShape(999.dp))
            .border(1.dp, border, RoundedCornerShape(999.dp))
            .padding(horizontal = 9.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        if (dot || pulse) {
            LivePulseDot(color = fg, animate = pulse, size = 6.dp)
        }
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = FontWeight.SemiBold,
                color = fg
            ),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
fun LivePulseDot(
    color: Color = AitbaarOk,
    animate: Boolean = true,
    size: Dp = 8.dp
) {
    val scale: Float
    val alpha: Float
    if (animate) {
        val transition = rememberInfiniteTransition(label = "live_pulse")
        val progress by transition.animateFloat(
            initialValue = 0f,
            targetValue = 1f,
            animationSpec = infiniteRepeatable(
                animation = tween(1400, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "pulse_value"
        )
        scale = 0.9f + progress * 0.35f
        alpha = 1f - progress * 0.45f
    } else {
        scale = 1f
        alpha = 1f
    }
    Box(
        modifier = Modifier
            .size(size)
            .scale(scale)
            .alpha(alpha)
            .background(color, CircleShape)
    )
}

@Composable
fun NoticeBanner(
    text: String,
    tone: BadgeTone = BadgeTone.NEUTRAL,
    icon: ImageVector = Icons.Outlined.Info,
    modifier: Modifier = Modifier
) {
    val (bg, fg, border) = when (tone) {
        BadgeTone.NEUTRAL -> Triple(AitbaarSurface, AitbaarInk, AitbaarLine)
        BadgeTone.OK -> Triple(AitbaarOkSoft, AitbaarOk, AitbaarOkBorder)
        BadgeTone.WARN -> Triple(AitbaarWarnSoft, AitbaarWarn, AitbaarWarnBorder)
        BadgeTone.BAD -> Triple(AitbaarBadSoft, AitbaarBad, AitbaarBadBorder)
        BadgeTone.BRAND -> Triple(AitbaarBrandSoft, AitbaarBrand, AitbaarBrandBorder)
    }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(bg)
            .border(1.dp, border, RoundedCornerShape(12.dp))
            .height(IntrinsicSize.Min),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(4.dp)
                .fillMaxHeight()
                .background(fg)
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.Top
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = fg,
                modifier = Modifier
                    .padding(top = 1.dp)
                    .size(18.dp)
            )
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall.copy(color = fg, lineHeight = 18.sp)
            )
        }
    }
}

@Composable
fun StatCard(
    label: String,
    value: String,
    hint: String? = null,
    icon: ImageVector? = null,
    accentColor: Color = AitbaarBrand,
    accentSoft: Color = AitbaarBrandSoft,
    modifier: Modifier = Modifier
) {
    AitbaarCard(
        modifier = modifier,
        contentPadding = PaddingValues(14.dp),
        shadowElevation = 1.dp
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label.uppercase(),
                style = MaterialTheme.typography.labelSmall.copy(
                    color = AitbaarMuted,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 0.7.sp
                ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f)
            )
            if (icon != null) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .background(accentSoft, RoundedCornerShape(8.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.headlineMedium.copy(
                fontWeight = FontWeight.Bold,
                color = AitbaarInk,
                fontFeatureSettings = "tnum"
            ),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
        if (!hint.isNullOrBlank()) {
            Spacer(Modifier.height(2.dp))
            Text(
                text = hint,
                style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun AttendanceProgressBar(
    present: Int,
    total: Int,
    modifier: Modifier = Modifier,
    trackColor: Color = AitbaarSurface,
    barColor: Color = AitbaarBrand
) {
    val progress = if (total > 0) (present.toFloat() / total.toFloat()).coerceIn(0f, 1f) else 0f
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(7.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(trackColor)
    ) {
        if (progress > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxHeight()
                    .fillMaxWidth(progress)
                    .clip(RoundedCornerShape(999.dp))
                    .background(barColor)
            )
        }
    }
}

@Composable
fun InitialsAvatar(
    name: String,
    size: Dp = 40.dp,
    containerColor: Color = AitbaarBrandSoft,
    contentColor: Color = AitbaarBrand,
    modifier: Modifier = Modifier
) {
    val initials = name
        .trim()
        .split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .take(2)
        .mapNotNull { it.firstOrNull()?.uppercaseChar() }
        .joinToString("")
        .ifBlank { "A" }

    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(containerColor),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            style = MaterialTheme.typography.labelMedium.copy(
                color = contentColor,
                fontWeight = FontWeight.Bold,
                fontSize = (size.value * 0.34f).sp
            ),
            maxLines = 1
        )
    }
}

@Composable
fun ActionTileCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    accentColor: Color = AitbaarBrand,
    accentSoft: Color = AitbaarBrandSoft
) {
    Surface(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 84.dp),
        shape = RoundedCornerShape(14.dp),
        color = if (enabled) AitbaarWhite else AitbaarSurface,
        shadowElevation = if (enabled) 1.dp else 0.dp,
        border = BorderStroke(1.dp, if (enabled) AitbaarLine.copy(alpha = 0.9f) else AitbaarLine.copy(alpha = 0.5f))
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .background(if (enabled) accentSoft else AitbaarLine.copy(alpha = 0.4f), RoundedCornerShape(9.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = if (enabled) accentColor else AitbaarMuted,
                    modifier = Modifier.size(18.dp)
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall.copy(
                        color = if (enabled) AitbaarInk else AitbaarMuted,
                        fontWeight = FontWeight.SemiBold
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelSmall.copy(color = AitbaarMuted),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun LinkShareRow(
    label: String,
    url: String,
    badgeText: String? = null,
    badgeTone: BadgeTone = BadgeTone.NEUTRAL,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onOpen: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(AitbaarSurface)
            .border(1.dp, AitbaarLine, RoundedCornerShape(12.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge.copy(color = AitbaarInk, fontWeight = FontWeight.SemiBold)
            )
            if (badgeText != null) {
                StatusBadge(text = badgeText, tone = badgeTone, dot = true, pulse = badgeTone == BadgeTone.OK)
            }
        }
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = AitbaarWhite,
            border = BorderStroke(1.dp, AitbaarLine),
            modifier = Modifier.fillMaxWidth()
        ) {
            Text(
                text = url,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = AitbaarMuted,
                    fontFamily = FontFamily.Monospace
                ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp)
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AitbaarSecondaryButton(
                text = "Copy",
                icon = Icons.Outlined.ContentCopy,
                onClick = onCopy,
                modifier = Modifier.weight(1f)
            )
            IconButton(
                onClick = onShare,
                modifier = Modifier
                    .border(1.dp, AitbaarLine, RoundedCornerShape(10.dp))
                    .background(AitbaarWhite, RoundedCornerShape(10.dp))
            ) {
                Icon(Icons.Outlined.Share, contentDescription = "Share $label", tint = AitbaarBrand, modifier = Modifier.size(18.dp))
            }
            IconButton(
                onClick = onOpen,
                modifier = Modifier
                    .border(1.dp, AitbaarLine, RoundedCornerShape(10.dp))
                    .background(AitbaarWhite, RoundedCornerShape(10.dp))
            ) {
                Icon(Icons.Outlined.OpenInNew, contentDescription = "Open $label", tint = AitbaarBrand, modifier = Modifier.size(18.dp))
            }
        }
    }
}

@Composable
fun EmptyStateCard(
    title: String,
    description: String? = null,
    icon: ImageVector? = null,
    action: (@Composable () -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = AitbaarWhite,
        border = BorderStroke(1.dp, AitbaarLine)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (icon != null) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .background(AitbaarBrandSoft.copy(alpha = 0.65f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .background(AitbaarBrandSoft, CircleShape),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = AitbaarBrand,
                            modifier = Modifier.size(24.dp)
                        )
                    }
                }
                Spacer(Modifier.height(4.dp))
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.SemiBold,
                    color = AitbaarInk
                ),
                textAlign = TextAlign.Center
            )
            if (!description.isNullOrBlank()) {
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted, lineHeight = 18.sp),
                    textAlign = TextAlign.Center
                )
            }
            if (action != null) {
                Spacer(Modifier.height(6.dp))
                action()
            }
        }
    }
}

@Composable
fun SectionHeader(
    eyebrow: String? = null,
    title: String,
    description: String? = null,
    trailing: (@Composable () -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top
    ) {
        Column(modifier = Modifier.weight(1f)) {
            if (!eyebrow.isNullOrBlank()) {
                Text(
                    text = eyebrow.uppercase(),
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = AitbaarBrand,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.0.sp
                    )
                )
                Spacer(Modifier.height(3.dp))
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge.copy(
                    color = AitbaarInk,
                    fontWeight = FontWeight.Bold
                )
            )
            if (!description.isNullOrBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted, lineHeight = 18.sp)
                )
            }
        }
        if (trailing != null) {
            Spacer(Modifier.width(8.dp))
            trailing()
        }
    }
}

@Composable
fun AitbaarPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.heightIn(min = 48.dp),
        shape = RoundedCornerShape(10.dp),
        elevation = ButtonDefaults.buttonElevation(defaultElevation = 1.dp, pressedElevation = 0.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = AitbaarBrand,
            contentColor = AitbaarWhite,
            disabledContainerColor = AitbaarBrand.copy(alpha = 0.4f),
            disabledContentColor = AitbaarWhite.copy(alpha = 0.85f)
        ),
        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp)
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun AitbaarSecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.heightIn(min = 48.dp),
        shape = RoundedCornerShape(10.dp),
        border = BorderStroke(1.dp, if (enabled) AitbaarLine else AitbaarLine.copy(alpha = 0.5f)),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = AitbaarWhite,
            contentColor = AitbaarInk,
            disabledContentColor = AitbaarMuted
        ),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
    ) {
        if (icon != null) {
            Icon(
                icon,
                contentDescription = null,
                modifier = Modifier.size(18.dp),
                tint = if (enabled) AitbaarBrand else AitbaarMuted
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun AitbaarDangerButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.heightIn(min = 48.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = AitbaarBad,
            contentColor = AitbaarWhite
        ),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp)
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun AitbaarTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    supportingText: String? = null,
    isError: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
    leadingIcon: ImageVector? = null,
    trailingIcon: (@Composable () -> Unit)? = null,
    readOnly: Boolean = false,
    enabled: Boolean = true,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    visualTransformation: VisualTransformation = VisualTransformation.None
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it, color = AitbaarMuted.copy(alpha = 0.65f)) } },
        supportingText = supportingText?.let { { Text(it) } },
        isError = isError,
        singleLine = singleLine,
        minLines = minLines,
        readOnly = readOnly,
        enabled = enabled,
        keyboardOptions = keyboardOptions,
        visualTransformation = visualTransformation,
        leadingIcon = leadingIcon?.let { { Icon(it, contentDescription = null, tint = AitbaarMuted) } },
        trailingIcon = trailingIcon,
        shape = RoundedCornerShape(10.dp),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = AitbaarBrand,
            unfocusedBorderColor = AitbaarLine,
            focusedLabelColor = AitbaarBrand,
            cursorColor = AitbaarBrand,
            focusedContainerColor = AitbaarWhite,
            unfocusedContainerColor = AitbaarWhite
        )
    )
}

