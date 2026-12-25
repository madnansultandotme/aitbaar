package digital.zeppelinlabs.aitbaar.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val ColorPaletteSurfaceHigh = androidx.compose.ui.graphics.Color(0xFFECEFF3)

private val AitbaarLightColorScheme = lightColorScheme(
    primary = AitbaarBrand,
    onPrimary = AitbaarWhite,
    primaryContainer = AitbaarBrandSoft,
    onPrimaryContainer = AitbaarBrand,
    secondary = AitbaarBrandHover,
    onSecondary = AitbaarWhite,
    secondaryContainer = AitbaarSurface,
    onSecondaryContainer = AitbaarInk,
    tertiary = AitbaarGoldAccent,
    onTertiary = AitbaarWhite,
    background = AitbaarCanvas,
    onBackground = AitbaarInk,
    surface = AitbaarWhite,
    onSurface = AitbaarInk,
    surfaceVariant = AitbaarSurface,
    onSurfaceVariant = AitbaarMuted,
    surfaceContainerLowest = AitbaarWhite,
    surfaceContainerLow = AitbaarSurface,
    surfaceContainer = AitbaarSurface,
    surfaceContainerHigh = ColorPaletteSurfaceHigh,
    surfaceContainerHighest = AitbaarLine,
    outline = AitbaarLine,
    outlineVariant = AitbaarLine,
    error = AitbaarBad,
    onError = AitbaarWhite,
    errorContainer = AitbaarBadSoft,
    onErrorContainer = AitbaarBad
)

val AitbaarShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(6.dp),
    medium = RoundedCornerShape(10.dp),
    large = RoundedCornerShape(14.dp),
    extraLarge = RoundedCornerShape(20.dp)
)

@Composable
fun AitbaarTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = AitbaarLightColorScheme,
        typography = AitbaarTypography,
        shapes = AitbaarShapes,
        content = content
    )
}
