package com.example.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "aitbaar_session")

class SessionStore(private val context: Context) {
    private val keyUserId = stringPreferencesKey("active_user_id")
    private val keyParticipantEmail = stringPreferencesKey("verified_participant_email")

    val activeUserId: Flow<String?> = context.dataStore.data.map { it[keyUserId] }
    val participantEmail: Flow<String?> = context.dataStore.data.map { it[keyParticipantEmail] }

    suspend fun setActiveUserId(userId: String?) {
        context.dataStore.edit { prefs ->
            if (userId == null) prefs.remove(keyUserId) else prefs[keyUserId] = userId
        }
    }

    suspend fun setParticipantEmail(email: String?) {
        context.dataStore.edit { prefs ->
            if (email == null) prefs.remove(keyParticipantEmail) else prefs[keyParticipantEmail] = email
        }
    }
}
