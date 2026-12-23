package digital.zeppelinlabs.aitbaar.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "aitbaar_session")

class SessionStore(private val context: Context) {
    private val keyUserId = stringPreferencesKey("active_user_id")
    private val keyParticipantEmail = stringPreferencesKey("verified_participant_email")
    private val keyAuthCookie = stringPreferencesKey("live_auth_cookie")
    private val keyIsLiveSession = booleanPreferencesKey("is_live_session")
    private val keyLiveUserName = stringPreferencesKey("live_user_name")
    private val keyLiveUserEmail = stringPreferencesKey("live_user_email")
    private val keyLiveUserRole = stringPreferencesKey("live_user_role")

    val activeUserId: Flow<String?> = context.dataStore.data.map { it[keyUserId] }
    val participantEmail: Flow<String?> = context.dataStore.data.map { it[keyParticipantEmail] }
    val authCookie: Flow<String?> = context.dataStore.data.map { it[keyAuthCookie] }
    val isLiveSession: Flow<Boolean> = context.dataStore.data.map { it[keyIsLiveSession] ?: false }
    val liveUserName: Flow<String?> = context.dataStore.data.map { it[keyLiveUserName] }
    val liveUserEmail: Flow<String?> = context.dataStore.data.map { it[keyLiveUserEmail] }
    val liveUserRole: Flow<String?> = context.dataStore.data.map { it[keyLiveUserRole] }

    suspend fun setActiveUserId(userId: String?) {
        context.dataStore.edit { prefs ->
            if (userId == null) prefs.remove(keyUserId) else prefs[keyUserId] = userId
            prefs[keyIsLiveSession] = false
        }
    }

    suspend fun setLiveSession(cookie: String?, userId: String, name: String, email: String, role: String) {
        context.dataStore.edit { prefs ->
            prefs[keyIsLiveSession] = true
            prefs[keyUserId] = userId
            prefs[keyLiveUserName] = name
            prefs[keyLiveUserEmail] = email
            prefs[keyLiveUserRole] = role
            if (cookie.isNullOrBlank()) prefs.remove(keyAuthCookie) else prefs[keyAuthCookie] = cookie
        }
    }

    suspend fun clearAuthSession() {
        context.dataStore.edit { prefs ->
            prefs.remove(keyUserId)
            prefs.remove(keyAuthCookie)
            prefs.remove(keyLiveUserName)
            prefs.remove(keyLiveUserEmail)
            prefs.remove(keyLiveUserRole)
            prefs[keyIsLiveSession] = false
        }
    }

    suspend fun setParticipantEmail(email: String?) {
        context.dataStore.edit { prefs ->
            if (email == null) prefs.remove(keyParticipantEmail) else prefs[keyParticipantEmail] = email
        }
    }
}
