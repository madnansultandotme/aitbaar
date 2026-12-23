package com.example

import android.app.Application
import com.example.data.local.AitbaarDatabase
import com.example.data.local.SessionStore
import com.example.data.repository.AitbaarRepository

class AitbaarApplication : Application() {
    lateinit var repository: AitbaarRepository
        private set

    override fun onCreate() {
        super.onCreate()
        val db = AitbaarDatabase.getInstance(this)
        val session = SessionStore(this)
        repository = AitbaarRepository(db.dao(), session)
    }
}
