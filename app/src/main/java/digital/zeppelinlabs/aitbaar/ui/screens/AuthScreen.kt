package digital.zeppelinlabs.aitbaar.ui.screens

import android.util.Patterns
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import digital.zeppelinlabs.aitbaar.R
import digital.zeppelinlabs.aitbaar.ui.AitbaarViewModel
import digital.zeppelinlabs.aitbaar.ui.components.*
import digital.zeppelinlabs.aitbaar.ui.theme.*

@Composable
fun AuthScreen(
    vm: AitbaarViewModel,
    onSignedIn: () -> Unit,
    onOpenPublicVerify: () -> Unit
) {
    val state by vm.uiState.collectAsStateWithLifecycle()
    var isRegister by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var twoFactorCode by remember { mutableStateOf("") }
    var useBackupCode by remember { mutableStateOf(false) }
    val needsTwoFactor = state.authTwoFactorPending

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(AitbaarSurface)
            .safeDrawingPadding()
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 20.dp)
                .widthIn(max = 520.dp)
                .align(Alignment.TopCenter),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            AitbaarBrandLogo(iconSize = 40.dp)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(132.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, AitbaarLine, RoundedCornerShape(14.dp))
                    .background(AitbaarWhite)
            ) {
                Image(
                    painter = painterResource(id = R.drawable.img_hero_banner),
                    contentDescription = "Aitbaar verified attendance illustration",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            }

            AitbaarCard(contentPadding = PaddingValues(20.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    StatusBadge("aitbaar.zebuilderspakistan.tech", BadgeTone.BRAND)
                    if (!state.isOnline) {
                        StatusBadge("Offline", BadgeTone.WARN)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    text = when {
                        needsTwoFactor -> "Verify your identity"
                        isRegister -> "Create organizer account"
                        else -> "Sign in to continue"
                    },
                    style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.SemiBold)
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = when {
                        needsTwoFactor && useBackupCode ->
                            "Enter one of your saved backup codes to finish signing in."
                        needsTwoFactor ->
                            "Enter the 6-digit code from your authenticator app to finish signing in."
                        isRegister ->
                            "Creates a live organizer account on aitbaar.zebuilderspakistan.tech (minimum 10-character password)."
                        else ->
                            "Access your events, download guest lists, and run fast offline door check-in."
                    },
                    style = MaterialTheme.typography.bodySmall.copy(color = AitbaarMuted)
                )
                Spacer(Modifier.height(16.dp))
                if (needsTwoFactor) {
                    OutlinedTextField(
                        value = twoFactorCode,
                        onValueChange = { twoFactorCode = it },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("auth_two_factor_input"),
                        label = { Text(if (useBackupCode) "Backup code" else "Authenticator code") },
                        keyboardOptions = KeyboardOptions(
                            keyboardType = if (useBackupCode) KeyboardType.Ascii else KeyboardType.Number
                        ),
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AitbaarBrand,
                            unfocusedBorderColor = AitbaarLine,
                            focusedLabelColor = AitbaarBrand,
                            cursorColor = AitbaarBrand
                        )
                    )
                } else if (isRegister) {
                    AitbaarTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = "Full name",
                        leadingIcon = Icons.Outlined.Person,
                        modifier = Modifier.testTag("auth_name_input")
                    )
                    Spacer(Modifier.height(10.dp))
                }
                if (!needsTwoFactor) {
                    AitbaarTextField(
                        value = email,
                        onValueChange = { email = it },
                        label = "Email",
                        placeholder = "you@domain.com",
                        leadingIcon = Icons.Outlined.Email,
                        modifier = Modifier.testTag("auth_email_input")
                    )
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("auth_password_input"),
                        label = { Text(if (isRegister) "Password (min 10 chars)" else "Password") },
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        leadingIcon = { Icon(Icons.Outlined.Lock, contentDescription = null, tint = AitbaarMuted) },
                        trailingIcon = {
                            IconButton(onClick = { showPassword = !showPassword }) {
                                Icon(
                                    imageVector = if (showPassword) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                    contentDescription = if (showPassword) "Hide password" else "Show password",
                                    tint = AitbaarMuted
                                )
                            }
                        },
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = AitbaarBrand,
                            unfocusedBorderColor = AitbaarLine,
                            focusedLabelColor = AitbaarBrand,
                            cursorColor = AitbaarBrand
                        )
                    )
                }
                Spacer(Modifier.height(18.dp))
                AitbaarPrimaryButton(
                    text = when {
                        state.liveSyncLoading -> "Please wait..."
                        needsTwoFactor -> "Verify Code"
                        isRegister -> "Create Account"
                        else -> "Sign In"
                    },
                    onClick = {
                        if (needsTwoFactor) {
                            val code = twoFactorCode.trim()
                            if (code.isBlank()) {
                                vm.showMessage(if (useBackupCode) "Enter a backup code." else "Enter the 6-digit authenticator code.")
                            } else if (!useBackupCode && !Regex("^\\d{6}$").matches(code)) {
                                vm.showMessage("The authenticator code must contain 6 digits.")
                            } else {
                                vm.verifySignInTwoFactor(code, useBackupCode) { onSignedIn() }
                            }
                        } else {
                            val normalizedEmail = email.trim()
                            if (!Patterns.EMAIL_ADDRESS.matcher(normalizedEmail).matches()) {
                                vm.showMessage("Enter a valid email address.")
                            } else if (password.isBlank()) {
                                vm.showMessage("Enter your password.")
                            } else if (isRegister && name.isBlank()) {
                                vm.showMessage("Enter your full name.")
                            } else if (isRegister && password.length < 10) {
                                vm.showMessage("Password must be at least 10 characters.")
                            } else if (isRegister) {
                                vm.registerOrganizer(name, normalizedEmail, password) { onSignedIn() }
                            } else {
                                vm.signIn(normalizedEmail, password) { onSignedIn() }
                            }
                        }
                    },
                    enabled = !state.liveSyncLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("auth_submit_button")
                )
                Spacer(Modifier.height(6.dp))
                if (needsTwoFactor) {
                    TextButton(
                        onClick = { useBackupCode = !useBackupCode; twoFactorCode = "" },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text(if (useBackupCode) "Use authenticator app" else "Use a backup code", color = AitbaarBrand)
                    }
                    TextButton(
                        onClick = {
                            vm.cancelTwoFactorSignIn()
                            twoFactorCode = ""
                            useBackupCode = false
                        },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text("Back to sign in", color = AitbaarMuted)
                    }
                } else {
                    TextButton(
                        onClick = { isRegister = !isRegister },
                        modifier = Modifier.align(Alignment.CenterHorizontally)
                    ) {
                        Text(
                            if (isRegister) "Already have an account? Sign in" else "New organizer? Create account",
                            color = AitbaarBrand
                        )
                    }
                }
            }

            if (!state.isOnline) {
                NoticeBanner(
                    text = "You are offline. Reconnect to sign in — once signed in, downloaded events work completely offline.",
                    tone = BadgeTone.WARN
                )
            }

            HorizontalDivider(color = AitbaarLine, modifier = Modifier.padding(vertical = 2.dp))

            AitbaarSecondaryButton(
                text = "Verify a Certificate (Public)",
                icon = Icons.Outlined.Verified,
                onClick = onOpenPublicVerify,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("auth_public_verify_button")
            )
            Spacer(Modifier.height(8.dp))
        }
    }
}
